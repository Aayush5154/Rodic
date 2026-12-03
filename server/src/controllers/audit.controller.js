const asyncHandler = require('../middleware/async-handler');
const auditService = require('../services/audit.service');

const listAuditLogs = asyncHandler(async (req, res) => {
  const result = await auditService.listAuditLogs(req.validated.query);
  res.json({ data: result.logs, meta: result.meta });
});

module.exports = { listAuditLogs };
