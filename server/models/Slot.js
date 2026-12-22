const mongoose = require('mongoose');

const MODES = ['chat', 'video', 'in-person'];

// A time slot a doctor opens for consultations. Users can only book "available" slots.
const slotSchema = new mongoose.Schema(
  {
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    mode: { type: String, enum: MODES, required: true },
    status: { type: String, enum: ['available', 'booked'], default: 'available' },
  },
  { timestamps: true }
);

slotSchema.index({ doctor: 1, startAt: 1 });

module.exports = mongoose.model('Slot', slotSchema);
module.exports.MODES = MODES;
