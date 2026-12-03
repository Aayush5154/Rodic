const { Package, ROLES } = require('../models');
const { forbidden, notFound } = require('../utils/app-error');

function hasPackageAccess(user, packageId) {
  if (user.role === ROLES.ADMIN) return true;
  return user.assignedPackages.some(
    (assignedId) => assignedId.toString() === packageId.toString(),
  );
}

async function getPackageForUser(user, packageId, { session = null } = {}) {
  const query = Package.findById(packageId);
  if (session) query.session(session);
  const roadPackage = await query;

  if (!roadPackage) {
    throw notFound('The requested package was not found.', 'PACKAGE_NOT_FOUND');
  }

  if (!hasPackageAccess(user, roadPackage._id)) {
    throw forbidden('You are not assigned to this package.', 'PACKAGE_ACCESS_DENIED');
  }

  return roadPackage;
}

function referenceId(value) {
  return value && value._id ? value._id : value;
}

function assertRfiAccess(user, rfi) {
  if (user.role === ROLES.ADMIN) return;

  if (user.role === ROLES.CONTRACTOR) {
    if (referenceId(rfi.createdBy).toString() !== user._id.toString()) {
      throw forbidden('Contractors can only access their own RFIs.', 'RFI_ACCESS_DENIED');
    }
    return;
  }

  if (!hasPackageAccess(user, referenceId(rfi.packageId))) {
    throw forbidden('You are not assigned to the package for this RFI.', 'RFI_ACCESS_DENIED');
  }
}

function rfiScopeForUser(user) {
  if (user.role === ROLES.ADMIN) return {};

  if (user.role === ROLES.CONTRACTOR) {
    return { createdBy: user._id };
  }

  return { packageId: { $in: user.assignedPackages } };
}

module.exports = {
  hasPackageAccess,
  getPackageForUser,
  assertRfiAccess,
  rfiScopeForUser,
};
