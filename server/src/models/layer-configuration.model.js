const mongoose = require('mongoose');
const { LAYER_NAMES } = require('./constants');
const { integerValidation } = require('./validators');

const layerConfigurationSchema = new mongoose.Schema(
  {
    packageId: { type: mongoose.Schema.Types.ObjectId, ref: 'Package', required: true },
    name: { type: String, enum: LAYER_NAMES, required: true },
    order: { type: Number, required: true, min: 1, max: 6, validate: integerValidation },
    curingHours: { type: Number, default: 0, min: 0 },
    workflowVersion: { type: Number, default: 0, min: 0, validate: integerValidation },
  },
  { timestamps: true },
);

layerConfigurationSchema.index({ packageId: 1, name: 1 }, { unique: true });
layerConfigurationSchema.index({ packageId: 1, order: 1 }, { unique: true });

module.exports = mongoose.model('LayerConfiguration', layerConfigurationSchema);
