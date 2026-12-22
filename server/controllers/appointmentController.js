const mongoose = require('mongoose');
const Slot = require('../models/Slot');
const Appointment = require('../models/Appointment');
const User = require('../models/User');
const DoctorReview = require('../models/DoctorReview');
const { isApprovedDoctor } = require('../utils/care');
const { notify } = require('../utils/notify');

const MODE_LABELS = { chat: 'chat', video: 'video call', 'in-person': 'in-person visit' };

function when(date) {
  return new Date(date).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

// POST /api/appointments   body: { slotId, reason, adviceConsent }
async function bookAppointment(req, res, next) {
  try {
    const errors = {};
    const reason = String(req.body.reason || '').trim();
    if (!mongoose.isValidObjectId(req.body.slotId)) errors.slotId = 'Please choose a time slot.';
    if (reason.length < 5) errors.reason = 'Please describe the reason for the consultation (at least 5 characters).';
    else if (reason.length > 500) errors.reason = 'The reason must be 500 characters or fewer.';
    if (req.body.adviceConsent !== true) {
      errors.adviceConsent = 'Please confirm that you agree to receive medical advice from this doctor.';
    }
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });
    }

    const slot = await Slot.findById(req.body.slotId);
    if (!slot) return res.status(404).json({ success: false, message: 'This slot no longer exists.' });

    // Only approved (compatible) doctors can be booked
    const doctor = await User.findById(slot.doctor);
    if (!isApprovedDoctor(doctor)) {
      return res.status(400).json({ success: false, message: 'This doctor is not available for appointments.' });
    }

    // Atomic booking: only succeeds if the slot is still available and in the future.
    // If two users click at the same moment, only one of them gets the slot.
    const booked = await Slot.findOneAndUpdate(
      { _id: slot._id, status: 'available', startAt: { $gt: new Date() } },
      { status: 'booked' },
      { new: true }
    );
    if (!booked) {
      return res.status(409).json({ success: false, message: 'Sorry, this slot has just been booked or has already started. Please choose another one.' });
    }

    let appointment;
    try {
      appointment = await Appointment.create({
        slot: booked._id,
        user: req.user._id,
        doctor: booked.doctor,
        startAt: booked.startAt,
        endAt: booked.endAt,
        mode: booked.mode,
        reason,
        adviceConsent: true,
      });
    } catch (createError) {
      // Give the slot back if saving the appointment failed
      await Slot.updateOne({ _id: booked._id }, { status: 'available' });
      throw createError;
    }

    await notify(booked.doctor, {
      type: 'appointment',
      title: 'New appointment booked',
      message: `${req.user.name} booked a ${MODE_LABELS[booked.mode]} on ${when(booked.startAt)}.`,
      link: '/appointments',
    });

    res.status(201).json({
      success: true,
      message: `Appointment confirmed with Dr. ${doctor.name} on ${when(booked.startAt)} (${MODE_LABELS[booked.mode]}).`,
      appointment,
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/appointments?scope=upcoming|past|all
// Users see their own appointments, doctors see the appointments booked with them.
async function getAppointments(req, res, next) {
  try {
    const filter = req.user.role === 'doctor' ? { doctor: req.user._id } : { user: req.user._id };
    const now = new Date();
    const scope = req.query.scope || 'upcoming';
    if (scope === 'upcoming') {
      filter.endAt = { $gte: now };
      filter.status = 'booked';
    } else if (scope === 'past') {
      filter.$or = [{ endAt: { $lt: now } }, { status: { $in: ['completed', 'cancelled'] } }];
    } else if (scope !== 'all') {
      return res.status(400).json({ success: false, message: 'Scope must be upcoming, past or all.' });
    }

    const appointments = await Appointment.find(filter)
      .sort({ startAt: scope === 'upcoming' ? 1 : -1 })
      .limit(200)
      .populate('user', 'name email age gender')
      .populate('doctor', 'name doctorProfile.specialization doctorProfile.clinicAddress');

    const reviewed = await DoctorReview.find({ appointment: { $in: appointments.map((a) => a._id) } }).select('appointment rating');
    const reviewMap = {};
    reviewed.forEach((r) => {
      reviewMap[String(r.appointment)] = r.rating;
    });

    res.json({
      success: true,
      appointments: appointments.map((a) => ({ ...a.toObject(), myRating: reviewMap[String(a._id)] || null })),
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/appointments/:id   - one appointment (only the two people involved)
async function getAppointment(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    const appointment = await Appointment.findOne({ _id: req.params.id, $or: [{ user: req.user._id }, { doctor: req.user._id }] })
      .populate('user', 'name')
      .populate('doctor', 'name doctorProfile.specialization');
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    res.json({ success: true, appointment });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/appointments/:id/cancel   body: { reason }
async function cancelAppointment(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    const isDoctor = req.user.role === 'doctor';
    const appointment = await Appointment.findOne({ _id: req.params.id, [isDoctor ? 'doctor' : 'user']: req.user._id });
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    if (appointment.status !== 'booked') {
      return res.status(400).json({ success: false, message: `This appointment is already ${appointment.status}.` });
    }
    if (appointment.startAt <= new Date()) {
      return res.status(400).json({ success: false, message: 'An appointment that has already started cannot be cancelled.' });
    }
    const reason = String(req.body.reason || '').trim();
    if (reason.length > 300) {
      return res.status(400).json({ success: false, message: 'The reason must be 300 characters or fewer.', errors: { reason: 'The reason must be 300 characters or fewer.' } });
    }

    appointment.status = 'cancelled';
    appointment.cancelledBy = isDoctor ? 'doctor' : 'user';
    appointment.cancelReason = reason;
    await appointment.save();
    // The time becomes free again so another user can book it
    await Slot.updateOne({ _id: appointment.slot }, { status: 'available' });

    const otherPerson = isDoctor ? appointment.user : appointment.doctor;
    await notify(otherPerson, {
      type: 'appointment',
      title: 'Appointment cancelled',
      message: `${isDoctor ? 'Dr. ' : ''}${req.user.name} cancelled the appointment on ${when(appointment.startAt)}.${reason ? ` Reason: ${reason}` : ''}`,
      link: '/appointments',
    });
    res.json({ success: true, message: 'Appointment cancelled.', appointment });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/appointments/:id/complete   body: { doctorNotes }   (doctor only)
// The doctor writes the advice / summary and marks the consultation as completed.
// It can be called again later to update the notes.
async function completeAppointment(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    const appointment = await Appointment.findOne({ _id: req.params.id, doctor: req.user._id });
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    if (appointment.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'A cancelled appointment cannot be completed.' });
    }
    if (appointment.startAt > new Date()) {
      return res.status(400).json({ success: false, message: 'You can complete an appointment only after it has started.' });
    }
    const notes = String(req.body.doctorNotes || '').trim();
    if (notes.length < 5) {
      return res.status(400).json({ success: false, message: 'Please write consultation notes (at least 5 characters).', errors: { doctorNotes: 'Please write consultation notes (at least 5 characters).' } });
    }
    if (notes.length > 3000) {
      return res.status(400).json({ success: false, message: 'Notes must be 3000 characters or fewer.', errors: { doctorNotes: 'Notes must be 3000 characters or fewer.' } });
    }
    // The user gave consent when booking; advice is only stored when that consent exists
    if (!appointment.adviceConsent) {
      return res.status(403).json({ success: false, message: 'The patient has not consented to receive medical advice.' });
    }

    const firstTime = appointment.status !== 'completed';
    appointment.status = 'completed';
    appointment.doctorNotes = notes;
    await appointment.save();

    await notify(appointment.user, {
      type: 'appointment',
      title: firstTime ? 'Consultation notes from your doctor' : 'Your doctor updated the consultation notes',
      message: `Dr. ${req.user.name} added notes for your appointment on ${when(appointment.startAt)}.`,
      link: '/appointments?tab=past',
    });
    res.json({ success: true, message: firstTime ? 'Appointment completed and notes shared with the patient.' : 'Notes updated.', appointment });
  } catch (error) {
    next(error);
  }
}

module.exports = { bookAppointment, getAppointments, getAppointment, cancelAppointment, completeAppointment };
