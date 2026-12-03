const asyncHandler = require('../middleware/async-handler');
const authService = require('../services/auth.service');

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.validated.body;
  const result = await authService.login(email, password);
  res.json({ data: result });
});

const logout = (req, res) => {
  // Tokens are stateless; the client discards the token on logout.
  res.status(204).send();
};

const me = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUser(req.user._id);
  res.json({ data: user });
});

module.exports = { login, logout, me };
