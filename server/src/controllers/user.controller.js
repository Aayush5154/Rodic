const asyncHandler = require('../middleware/async-handler');
const userService = require('../services/auth.service');

const listUsers = asyncHandler(async (req, res) => {
  const result = await userService.listUsers(req.validated.query);
  res.json({ data: result.users, meta: result.meta });
});

const createUser = asyncHandler(async (req, res) => {
  const user = await userService.createUser(req.user, req.validated.body);
  res.status(201).json({ data: user });
});

const getUser = asyncHandler(async (req, res) => {
  const user = await userService.getUser(req.validated.params.id);
  res.json({ data: user });
});

const updateUser = asyncHandler(async (req, res) => {
  const user = await userService.updateUser(
    req.user,
    req.validated.params.id,
    req.validated.body,
  );
  res.json({ data: user });
});

const assignPackages = asyncHandler(async (req, res) => {
  const user = await userService.assignPackages(
    req.user,
    req.validated.params.id,
    req.validated.body.packageIds,
  );
  res.json({ data: user });
});

module.exports = {
  listUsers,
  createUser,
  getUser,
  updateUser,
  assignPackages,
};
