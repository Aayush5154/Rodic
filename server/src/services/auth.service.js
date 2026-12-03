const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { jwtSecret, jwtExpiresIn } = require('../config/env');
const {
  User,
  Package,
  ROLES,
  ROLE_VALUES,
  AUDIT_ACTIONS,
} = require('../models');
const { AppError, unauthorized, forbidden, notFound, unprocessable } = require('../utils/app-error');
const { runInTransaction } = require('../utils/transaction');
const { recordAudit } = require('./audit.service');

const BCRYPT_ROUNDS = 12;

function sanitizeUser(user) {
  const value = user.toObject ? user.toObject() : user;
  return {
    id: value._id,
    name: value.name,
    email: value.email,
    role: value.role,
    assignedPackages: value.assignedPackages,
    isActive: value.isActive,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  };
}

function userAuditValues(user) {
  const safe = sanitizeUser(user);
  return {
    name: safe.name,
    email: safe.email,
    role: safe.role,
    assignedPackages: safe.assignedPackages,
    isActive: safe.isActive,
  };
}

async function login(email, password) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');

  if (!user) {
    throw unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw forbidden('This account is inactive.', 'INACTIVE_ACCOUNT');
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    throw unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const token = jwt.sign(
    { sub: user._id.toString(), role: user.role },
    jwtSecret,
    { expiresIn: jwtExpiresIn },
  );

  return { token, user: sanitizeUser(user) };
}

async function getCurrentUser(userId) {
  const user = await User.findById(userId);
  if (!user || !user.isActive) {
    throw unauthorized('The account is inactive or no longer exists.', 'INACTIVE_ACCOUNT');
  }
  return sanitizeUser(user);
}

async function validateAssignedPackages(packageIds, session) {
  const uniqueIds = [...new Set(packageIds.map((id) => id.toString()))];
  if (uniqueIds.length === 0) return [];

  const query = Package.find({ _id: { $in: uniqueIds } }).select('_id');
  if (session) query.session(session);
  const packages = await query;
  if (packages.length !== uniqueIds.length) {
    throw unprocessable(
      'One or more assigned packages do not exist.',
      'INVALID_PACKAGE_ASSIGNMENT',
    );
  }

  return uniqueIds;
}

async function createUser(actor, input) {
  if (!ROLE_VALUES.includes(input.role)) {
    throw unprocessable('The role is not valid.', 'INVALID_ROLE');
  }

  return runInTransaction(async (session) => {
    const existing = await User.findOne({ email: input.email.toLowerCase() }).session(session);
    if (existing) {
      throw new AppError(409, 'EMAIL_IN_USE', 'A user with this email already exists.');
    }

    const assignedPackages = await validateAssignedPackages(input.assignedPackages || [], session);
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

    const [user] = await User.create(
      [
        {
          name: input.name,
          email: input.email.toLowerCase(),
          passwordHash,
          role: input.role,
          assignedPackages,
          isActive: input.isActive !== false,
        },
      ],
      { session, ordered: true },
    );

    await recordAudit(
      {
        actor,
        action: AUDIT_ACTIONS.USER_CREATED,
        entityType: 'User',
        entityId: user._id,
        oldValue: null,
        newValue: userAuditValues(user),
      },
      session,
    );

    return sanitizeUser(user);
  });
}

async function listUsers({ page = 1, limit = 20, role, packageId, search }) {
  const filter = {};
  if (role) filter.role = role;
  if (packageId) filter.assignedPackages = packageId;
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    User.find(filter).sort({ name: 1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  return {
    users: users.map(sanitizeUser),
    meta: { page, limit, total, pages: Math.ceil(total / limit) || 0 },
  };
}

async function getUser(userId) {
  const user = await User.findById(userId);
  if (!user) throw notFound('The requested user was not found.', 'USER_NOT_FOUND');
  return sanitizeUser(user);
}

async function updateUser(actor, userId, input) {
  return runInTransaction(async (session) => {
    const user = await User.findById(userId).session(session);
    if (!user) throw notFound('The requested user was not found.', 'USER_NOT_FOUND');

    if (user._id.equals(actor._id)) {
      if (input.isActive === false) {
        throw unprocessable('You cannot deactivate your own account.', 'CANNOT_DEACTIVATE_SELF');
      }
      if (input.role && input.role !== ROLES.ADMIN) {
        throw unprocessable('You cannot remove your own admin role.', 'CANNOT_DEMOTE_SELF');
      }
    }

    if (input.email && input.email.toLowerCase() !== user.email) {
      const duplicate = await User.findOne({
        email: input.email.toLowerCase(),
        _id: { $ne: user._id },
      }).session(session);
      if (duplicate) {
        throw new AppError(409, 'EMAIL_IN_USE', 'A user with this email already exists.');
      }
    }

    const oldValue = userAuditValues(user);
    const updates = {};
    if (input.name !== undefined) updates.name = input.name;
    if (input.email !== undefined) updates.email = input.email.toLowerCase();
    if (input.role !== undefined) updates.role = input.role;
    if (input.isActive !== undefined) updates.isActive = input.isActive;
    if (input.password) {
      updates.passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    }
    if (input.assignedPackages !== undefined) {
      updates.assignedPackages = await validateAssignedPackages(input.assignedPackages, session);
    }

    Object.assign(user, updates);
    await user.save({ session });

    await recordAudit(
      {
        actor,
        action: AUDIT_ACTIONS.USER_UPDATED,
        entityType: 'User',
        entityId: user._id,
        oldValue,
        newValue: userAuditValues(user),
      },
      session,
    );

    return sanitizeUser(user);
  });
}

async function assignPackages(actor, userId, packageIds) {
  return runInTransaction(async (session) => {
    const user = await User.findById(userId).session(session);
    if (!user) throw notFound('The requested user was not found.', 'USER_NOT_FOUND');

    const oldValue = user.assignedPackages.map((id) => id.toString());
    user.assignedPackages = await validateAssignedPackages(packageIds, session);
    await user.save({ session });

    await recordAudit(
      {
        actor,
        action: AUDIT_ACTIONS.USER_PACKAGES_ASSIGNED,
        entityType: 'User',
        entityId: user._id,
        oldValue: { assignedPackages: oldValue },
        newValue: { assignedPackages: user.assignedPackages.map((id) => id.toString()) },
      },
      session,
    );

    return sanitizeUser(user);
  });
}

module.exports = {
  sanitizeUser,
  login,
  getCurrentUser,
  createUser,
  listUsers,
  getUser,
  updateUser,
  assignPackages,
};
