const mongoose = require('mongoose');

const DATA_TYPES = ['profile', 'vitals', 'workouts'];

// What a user has chosen to share with one doctor. The doctor can only see these items.
// Setting active to false revokes access immediately.
const dataShareSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    dataTypes: [{ type: String, enum: DATA_TYPES }],
    documents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Document' }],
    note: { type: String, trim: true, maxlength: 500, default: '' },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

dataShareSchema.index({ user: 1, doctor: 1 }, { unique: true });

module.exports = mongoose.model('DataShare', dataShareSchema);
module.exports.DATA_TYPES = DATA_TYPES;
