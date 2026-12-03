const { AuditLog } = require('../models');

async function recordAudit(
  { actor, action, entityType, entityId, oldValue = null, newValue = null },
  session = null,
) {
  const [log] = await AuditLog.create(
    [
      {
        userId: actor._id,
        userRole: actor.role,
        action,
        entityType,
        entityId,
        oldValue,
        newValue,
        timestamp: new Date(),
      },
    ],
    session ? { session, ordered: true } : { ordered: true },
  );

  return log;
}

async function listAuditLogs({ page = 1, limit = 20, entityType, entityId, action, userId, from, to }) {
  const filter = {};
  if (entityType) filter.entityType = entityType;
  if (entityId) filter.entityId = entityId;
  if (action) filter.action = action;
  if (userId) filter.userId = userId;
  if (from || to) {
    filter.timestamp = {};
    if (from) filter.timestamp.$gte = from;
    if (to) filter.timestamp.$lte = to;
  }

  const skip = (page - 1) * limit;
  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(limit)
      .populate('userId', 'name email role')
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  return {
    logs,
    meta: { page, limit, total, pages: Math.ceil(total / limit) || 0 },
  };
}

module.exports = { recordAudit, listAuditLogs };
