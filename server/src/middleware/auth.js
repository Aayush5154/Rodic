const jwt = require('jsonwebtoken');
const { jwtSecret } = require('../config/env');
const { User } = require('../models');
const { AppError, unauthorized, forbidden } = require('../utils/app-error');

async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
      throw unauthorized('A Bearer token is required.');
    }

    let payload;
    try {
      payload = jwt.verify(token, jwtSecret);
    } catch (error) {
      throw unauthorized('The authentication token is invalid or has expired.', 'INVALID_TOKEN');
    }

    const user = await User.findById(payload.sub).select('-passwordHash');
    if (!user || !user.isActive) {
      throw unauthorized('The account is inactive or no longer exists.', 'INACTIVE_ACCOUNT');
    }

    req.user = user;
    //hello from saksham starting opensource

    // hi its teating the applicaTION 
    next();
  } catch (error) {
    if (error instanceof AppError) return next(error);
    next(error);
  }
}

function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(unauthorized());
    }

    if (!roles.includes(req.user.role)) {
      return next(forbidden(`This action requires one of these roles: ${roles.join(', ')}.`));
    }

    return next();
  };
}

module.exports = { authenticate, requireRoles };
