const express = require('express');
const progressController = require('../controllers/progress.controller');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParams } = require('../validators/common');

const router = express.Router();

router.use(authenticate);

router.get(
  '/packages/:id',
  validate({ params: idParams }),
  progressController.getPackageProgress,
);

router.get(
  '/packages/:id/monthly',
  validate({ params: idParams }),
  progressController.getMonthlyProgress,
);

router.get(
  '/packages/:id/strip',
  validate({ params: idParams }),
  progressController.getStripView,
);

router.get(
  '/packages/:id/stuck',
  validate({ params: idParams }),
  progressController.getStuckStretches,
);

module.exports = router;
