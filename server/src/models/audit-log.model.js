const mongoose = require('mongoose');
const { ROLE_VALUES } = require('./constants');

const auditLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
    userRole: { type: String, enum: ROLE_VALUES, required: true, immutable: true },
    action: { type: String, required: true, trim: true, immutable: true },
    entityType: { type: String, required: true, trim: true, immutable: true },
    entityId: { type: mongoose.Schema.Types.ObjectId, required: true, immutable: true },
    oldValue: { type: mongoose.Schema.Types.Mixed, default: null, immutable: true },
    newValue: { type: mongoose.Schema.Types.Mixed, default: null, immutable: true },
    timestamp: { type: Date, default: Date.now, required: true, immutable: true },
  },
  { strict: 'throw' },
);

auditLogSchema.index({ entityType: 1, entityId: 1, timestamp: 1 });
auditLogSchema.index({ userId: 1, timestamp: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
