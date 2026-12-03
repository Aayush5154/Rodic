const express = require('express');
const rfiController = require('../controllers/rfi.controller');
const { authenticate, requireRoles } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { ROLES } = require('../models');
const {
  createRfiBody,
  updateRfiBody,
  submitRfiBody,
  scheduleInspectionBody,
  completeInspectionBody,
  approveRfiBody,
  rejectRfiBody,
  partialApproveRfiBody,
  createRevisionBody,
  listRfisQuery,
  idParams,
} = require('../validators/rfi.schemas');

const router = express.Router();

router.use(authenticate);

router.get('/', validate({ query: listRfisQuery }), rfiController.listRfis);

router.post(
  '/',
  requireRoles(ROLES.CONTRACTOR),
  validate({ body: createRfiBody }),
  rfiController.createRfi,
);

router.get('/:id', validate({ params: idParams }), rfiController.getRfi);

router.patch(
  '/:id',
  requireRoles(ROLES.CONTRACTOR),
  validate({ params: idParams, body: updateRfiBody }),
  rfiController.updateRfi,
);

router.post(
  '/:id/submit',
  requireRoles(ROLES.CONTRACTOR),
  validate({ params: idParams, body: submitRfiBody }),
  rfiController.submitRfi,
);

router.post(
  '/:id/schedule',
  requireRoles(ROLES.ENGINEER),
  validate({ params: idParams, body: scheduleInspectionBody }),
  rfiController.scheduleInspection,
);

router.post(
  '/:id/inspect',
  requireRoles(ROLES.ENGINEER),
  validate({ params: idParams, body: completeInspectionBody }),
  rfiController.completeInspection,
);

router.post(
  '/:id/approve',
  requireRoles(ROLES.ENGINEER),
  validate({ params: idParams, body: approveRfiBody }),
  rfiController.approveRfi,
);

router.post(
  '/:id/reject',
  requireRoles(ROLES.ENGINEER),
  validate({ params: idParams, body: rejectRfiBody }),
  rfiController.rejectRfi,
);

router.post(
  '/:id/partial-approve',
  requireRoles(ROLES.ENGINEER),
  validate({ params: idParams, body: partialApproveRfiBody }),
  rfiController.partialApproveRfi,
);

router.get(
  '/:id/revisions',
  validate({ params: idParams }),
  rfiController.listRevisions,
);

router.post(
  '/:id/revisions',
  requireRoles(ROLES.CONTRACTOR),
  validate({ params: idParams, body: createRevisionBody }),
  rfiController.createRevision,
);

router.get(
  '/:id/audit',
  validate({ params: idParams }),
  rfiController.listRfiAudit,
);

module.exports = router;
