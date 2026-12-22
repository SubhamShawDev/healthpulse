const mongoose = require('mongoose');
const { VITAL_TYPES, REMINDER_INTERVALS } = require('../utils/vitals');

// "Remind me to measure my blood pressure every 24 hours"
// The reminder scheduler (utils/reminderScheduler.js) checks nextDueAt every minute.
const reminderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    vitalType: { type: String, enum: Object.keys(VITAL_TYPES), required: true },
    intervalHours: { type: Number, enum: REMINDER_INTERVALS, required: true },
    note: { type: String, trim: true, maxlength: 100, default: '' },
    nextDueAt: { type: Date, required: true },
    lastSentAt: { type: Date, default: null },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

reminderSchema.index({ active: 1, nextDueAt: 1 });

module.exports = mongoose.model('Reminder', reminderSchema);
