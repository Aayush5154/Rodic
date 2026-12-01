const mongoose = require('mongoose');
const { integerValidation } = require('./validators');

const packageSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      match: /^[A-Z0-9-]+$/,
    },
    name: { type: String, required: true, trim: true, maxlength: 150 },
    lengthM: {
      type: Number,
      default: 20000,
      min: 20000,
      max: 20000,
      validate: integerValidation,
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

module.exports = mongoose.model('Package', packageSchema);
