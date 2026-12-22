const mongoose = require('mongoose');

// A booking of one slot by one user
const appointmentSchema = new mongoose.Schema(
  {
    slot: { type: mongoose.Schema.Types.ObjectId, ref: 'Slot', required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    mode: { type: String, enum: ['chat', 'video', 'in-person'], required: true },
    reason: { type: String, trim: true, required: true, maxlength: 500 },
    // The user must agree to receive medical advice from the doctor (Story 5 "Won't have")
    adviceConsent: { type: Boolean, required: true },
    status: { type: String, enum: ['booked', 'completed', 'cancelled'], default: 'booked' },
    cancelledBy: { type: String, enum: ['user', 'doctor', null], default: null },
    cancelReason: { type: String, trim: true, maxlength: 300, default: '' },
    doctorNotes: { type: String, trim: true, maxlength: 3000, default: '' }, // advice written by the doctor
    reminderSent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

appointmentSchema.index({ user: 1, startAt: -1 });
appointmentSchema.index({ doctor: 1, startAt: -1 });

module.exports = mongoose.model('Appointment', appointmentSchema);
