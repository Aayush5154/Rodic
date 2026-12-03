const express = require('express');
const packageController = require('../controllers/package.controller');
const { authenticate, requireRoles } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { ROLES } = require('../models');
const {
  createPackageBody,
  updatePackageBody,
  layerParams,
  updateLayerBody,
  idParams,
} = require('../validators/package.schemas');
const { updateMonthlyPlansBody } = require('../validators/plan.schemas');

const router = express.Router();

router.use(authenticate);

router.get('/', packageController.listPackages);

router.post(
  '/',
  requireRoles(ROLES.ADMIN),
  validate({ body: createPackageBody }),
  packageController.createPackage,
);

router.get('/:id', validate({ params: idParams }), packageController.getPackage);

router.get(
  '/:id/plans',
  validate({ params: idParams }),
  packageController.listPlans,
);

router.put(
  '/:id/plans',
  requireRoles(ROLES.PROJECT_MANAGER, ROLES.ADMIN),
  validate({ params: idParams, body: updateMonthlyPlansBody }),
  packageController.updatePlans,
);

router.patch(
  '/:id',
  requireRoles(ROLES.ADMIN),
  validate({ params: idParams, body: updatePackageBody }),
  packageController.updatePackage,
);

router.get(
  '/:id/layers',
  validate({ params: idParams }),
  packageController.listLayers,
);

router.patch(
  '/:id/layers/:layerId',
  requireRoles(ROLES.ADMIN),
  validate({ params: layerParams, body: updateLayerBody }),
  packageController.updateLayer,
);

module.exports = router;
