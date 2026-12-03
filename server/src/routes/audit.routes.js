const express = require('express');
const auditController = require('../controllers/audit.controller');
const { authenticate, requireRoles } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { ROLES } = require('../models');
const { listAuditLogsQuery } = require('../validators/audit.schemas');

const router = express.Router();

router.use(authenticate, requireRoles(ROLES.ADMIN));
router.get('/', validate({ query: listAuditLogsQuery }), auditController.listAuditLogs);

module.exports = router;
