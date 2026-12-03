const express = require('express');
const userController = require('../controllers/user.controller');
const { authenticate, requireRoles } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { ROLES } = require('../models');
const {
  listUsersQuery,
  createUserBody,
  updateUserBody,
  assignPackagesBody,
  idParams,
} = require('../validators/user.schemas');

const router = express.Router();

router.use(authenticate, requireRoles(ROLES.ADMIN));

router.get('/', validate({ query: listUsersQuery }), userController.listUsers);
router.post('/', validate({ body: createUserBody }), userController.createUser);
router.get('/:id', validate({ params: idParams }), userController.getUser);
router.patch(
  '/:id',
  validate({ params: idParams, body: updateUserBody }),
  userController.updateUser,
);
router.put(
  '/:id/packages',
  validate({ params: idParams, body: assignPackagesBody }),
  userController.assignPackages,
);

module.exports = router;
