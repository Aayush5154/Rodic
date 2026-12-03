const mongoose = require('mongoose');
const { integerValidation } = require('./validators');

const rfiLayerStateSchema = new mongoose.Schema(
  {
    packageId: { type: mongoose.Schema.Types.ObjectId, ref: 'Package', required: true },
    layerId: { type: mongoose.Schema.Types.ObjectId, ref: 'LayerConfiguration', required: true },
    nextSequence: { type: Number, default: 0, min: 0, validate: integerValidation },
    submissionLock: { type: Number, default: 0, min: 0, validate: integerValidation },
  },
  { timestamps: true },
);

rfiLayerStateSchema.index({ packageId: 1, layerId: 1 }, { unique: true });

module.exports = mongoose.model('RfiLayerState', rfiLayerStateSchema);
