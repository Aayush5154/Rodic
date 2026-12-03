const rateLimit = require('express-rate-limit');
const { loginRateLimitMax, nodeEnv } = require('../config/env');

const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: loginRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => nodeEnv === 'test',
  message: {
    error: {
      code: 'TOO_MANY_LOGIN_ATTEMPTS',
      message: 'Too many login attempts. Please try again later.',
    },
  },
});

module.exports = loginRateLimit;
