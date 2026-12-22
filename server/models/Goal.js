const mongoose = require('mongoose');
const { ACTIVITY_TYPES } = require('../utils/fitness');

// A workout goal, e.g. "Run 50 km between 1 Jan and 31 Jan".
// Progress is not stored - it is calculated from the user's workouts every time,
// so it is always accurate even after workouts are edited or deleted.
const goalSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, trim: true, maxlength: 60, default: '' },
    activityType: { type: String, enum: ['Any', ...ACTIVITY_TYPES], required: true },
    targetType: { type: String, enum: ['distance', 'duration'], required: true },
    targetValue: { type: Number, required: true, min: 1 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Goal', goalSchema);
