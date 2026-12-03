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

// Audit records are append-only. The schema fields are immutable, and these
// guards also block query-level update/delete operations. Development reset
// code bypasses Mongoose by using AuditLog.collection.deleteMany directly.
const blockedOperations = [
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'deleteOne',
  'deleteMany',
  'findOneAndDelete',
];

for (const operation of blockedOperations) {
  auditLogSchema.pre(operation, function blockAuditMutation(next) {
    if (this.getOptions && this.getOptions().bypassAuditGuard) {
      return next();
    }
    return next(new Error('Audit logs are append-only and cannot be updated or deleted.'));
  });
}

auditLogSchema.pre('save', function blockAuditSave(next) {
  if (!this.isNew) {
    return next(new Error('Audit logs are append-only and cannot be updated.'));
  }
  return next();
});

module.exports = mongoose.model('AuditLog', auditLogSchema);
