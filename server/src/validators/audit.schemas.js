const { z, objectId, pagination } = require('./common');

const listAuditLogsQuery = z
  .object({
    ...pagination,
    entityType: z.string().trim().max(80).optional(),
    entityId: objectId.optional(),
    action: z.string().trim().max(80).optional(),
    userId: objectId.optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
  })
  .strict();

module.exports = { listAuditLogsQuery };
