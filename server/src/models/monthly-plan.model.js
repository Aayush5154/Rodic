const mongoose = require('mongoose');
const { integerValidation } = require('./validators');

const monthlyPlanSchema = new mongoose.Schema(
  {
    packageId: { type: mongoose.Schema.Types.ObjectId, ref: 'Package', required: true },
    layerId: { type: mongoose.Schema.Types.ObjectId, ref: 'LayerConfiguration', required: true },
    month: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
    plannedM: {
      type: Number,
      required: true,
      min: 0,
      max: 20000,
      validate: integerValidation,
    },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

monthlyPlanSchema.index({ packageId: 1, layerId: 1, month: 1 }, { unique: true });

module.exports = mongoose.model('MonthlyPlan', monthlyPlanSchema);
