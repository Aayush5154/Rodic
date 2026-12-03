const mongoose = require('mongoose');
const { RFI_STATUS_VALUES } = require('./constants');
const { integerValidation } = require('./validators');

const approvedRangeSchema = new mongoose.Schema(
  {
    fromM: { type: Number, required: true, min: 0, max: 20000, validate: integerValidation },
    toM: {
      type: Number,
      required: true,
      min: 0,
      max: 20000,
      validate: [
        integerValidation,
        {
          validator(value) {
            return value > this.fromM;
          },
          message: 'Approved range end must be greater than its start.',
        },
      ],
    },
    approvedAt: { type: Date, required: true },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { _id: false },
);

const rejectedRangeSchema = new mongoose.Schema(
  {
    fromM: { type: Number, required: true, min: 0, max: 20000, validate: integerValidation },
    toM: {
      type: Number,
      required: true,
      min: 0,
      max: 20000,
      validate: [
        integerValidation,
        {
          validator(value) {
            return value > this.fromM;
          },
          message: 'Rejected range end must be greater than its start.',
        },
      ],
    },
    revisionRfiId: { type: mongoose.Schema.Types.ObjectId, ref: 'RFI', default: null },
  },
  { _id: false },
);

function rangesStayWithinRequest(ranges) {
  return ranges.every((range) => range.fromM >= this.fromM && range.toM <= this.toM);
}

const rfiSchema = new mongoose.Schema(
  {
    packageId: { type: mongoose.Schema.Types.ObjectId, ref: 'Package', required: true },
    layerId: { type: mongoose.Schema.Types.ObjectId, ref: 'LayerConfiguration', required: true },
    rootRfiId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RFI',
      default() {
        return this._id;
      },
    },
    parentRfiId: { type: mongoose.Schema.Types.ObjectId, ref: 'RFI', default: null },
    baseNumber: { type: String, required: true, uppercase: true, trim: true },
    number: { type: String, required: true, unique: true, uppercase: true, trim: true },
    revisionNumber: { type: Number, default: 0, min: 0, validate: integerValidation },
    fromM: { type: Number, required: true, min: 0, max: 20000, validate: integerValidation },
    toM: {
      type: Number,
      required: true,
      min: 0,
      max: 20000,
      validate: [
        integerValidation,
        {
          validator(value) {
            return value > this.fromM;
          },
          message: 'RFI range end must be greater than its start.',
        },
      ],
    },
    description: { type: String, default: '', trim: true, maxlength: 2000 },
    inspectionRemarks: { type: String, default: '', trim: true, maxlength: 2000 },
    decisionRemarks: { type: String, default: '', trim: true, maxlength: 2000 },
    status: { type: String, enum: RFI_STATUS_VALUES, default: 'Draft' },
    version: { type: Number, default: 0, min: 0, validate: integerValidation },
    approvedRanges: {
      type: [approvedRangeSchema],
      default: [],
      validate: {
        validator: rangesStayWithinRequest,
        message: 'Approved ranges must stay within the requested RFI range.',
      },
    },
    rejectedRanges: {
      type: [rejectedRangeSchema],
      default: [],
      validate: {
        validator: rangesStayWithinRequest,
        message: 'Rejected ranges must stay within the requested RFI range.',
      },
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    scheduledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    inspectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    decisionBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    submittedAt: { type: Date, default: null },
    scheduledAt: { type: Date, default: null },
    scheduledFor: { type: Date, default: null },
    inspectedAt: { type: Date, default: null },
    decisionAt: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

rfiSchema.index({ rootRfiId: 1, revisionNumber: 1 }, { unique: true });
rfiSchema.index({ packageId: 1, layerId: 1, status: 1, fromM: 1, toM: 1 });
rfiSchema.index({ packageId: 1, layerId: 1, status: 1, decisionAt: 1 });
rfiSchema.index({ packageId: 1, status: 1, submittedAt: 1 });

module.exports = mongoose.model('RFI', rfiSchema);
