const { z, email } = require('./common');

const loginBody = z
  .object({
    email,
    password: z.string().min(1, 'Password is required.').max(128),
  })
  .strict();

module.exports = { loginBody };
