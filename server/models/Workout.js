const mongoose = require('mongoose');
const { ACTIVITY_TYPES, INTENSITIES } = require('../utils/fitness');

// A short message of encouragement from a friend, stored inside the workout it is about
const cheerSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    message: { type: String, required: true, trim: true, maxlength: 200 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const workoutSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    activityType: { type: String, enum: ACTIVITY_TYPES, required: true },
    date: { type: Date, required: true },
    durationMinutes: { type: Number, required: true, min: 1, max: 1440 },
    distanceKm: { type: Number, default: null, min: 0 },
    intensity: { type: String, enum: INTENSITIES, required: true },
    notes: { type: String, trim: true, maxlength: 200, default: '' },
    // Always calculated by the server - never accepted from the browser
    caloriesBurned: { type: Number, required: true, min: 0 },
    weightUsedKg: { type: Number, required: true }, // the body weight used in the calculation
    cheers: { type: [cheerSchema], default: [] },
  },
  { timestamps: true }
);

// Makes "my workouts, newest first" queries fast
workoutSchema.index({ user: 1, date: -1 });

module.exports = mongoose.model('Workout', workoutSchema);
