const mongoose = require('mongoose');
const { VITAL_TYPES, SUGAR_CONTEXTS, STATUSES } = require('../utils/vitals');

// One vital sign reading. Blood pressure uses systolic + diastolic,
// every other type uses "value".
const vitalSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: Object.keys(VITAL_TYPES), required: true },
    systolic: { type: Number, default: null },
    diastolic: { type: Number, default: null },
    value: { type: Number, default: null },
    context: { type: String, enum: [...Object.keys(SUGAR_CONTEXTS), null], default: null }, // blood sugar only
    unit: { type: String, required: true },
    recordedAt: { type: Date, required: true },
    notes: { type: String, trim: true, maxlength: 200, default: '' },
    source: { type: String, enum: ['manual', 'import'], default: 'manual' },

    // Calculated by the server when the reading is saved
    status: { type: String, enum: STATUSES, required: true },
    healthyRange: { type: String, default: '' },
    alertMessage: { type: String, default: '' },
  },
  { timestamps: true }
);

vitalSchema.index({ user: 1, type: 1, recordedAt: -1 });

module.exports = mongoose.model('Vital', vitalSchema);
