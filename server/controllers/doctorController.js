const mongoose = require('mongoose');
const Doctor = require('../models/Doctor');
const Slot = require('../models/Slot');
const Appointment = require('../models/Appointment');
const DoctorReview = require('../models/DoctorReview');
const { isApprovedDoctor } = require('../utils/care');
const { notify } = require('../utils/notify');

// Only approved, active doctors are shown to users
const APPROVED_DOCTOR = { isActive: true, approvalStatus: 'approved' };
// The public part of a doctor's profile (no email, password or reading list)
const PUBLIC_FIELDS = 'name specialization qualification experienceYears clinicAddress about';

// Average rating and number of reviews for a list of doctor ids
async function ratingsFor(doctorIds) {
  const rows = await DoctorReview.aggregate([
    { $match: { doctor: { $in: doctorIds } } },
    { $group: { _id: '$doctor', average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  const map = {};
  rows.forEach((r) => {
    map[String(r._id)] = { average: Math.round(r.average * 10) / 10, count: r.count };
  });
  return map;
}

// GET /api/doctors?search=&specialization=   - directory of approved doctors
async function getDoctors(req, res, next) {
  try {
    const filter = { ...APPROVED_DOCTOR };
    if (req.query.specialization) filter.specialization = req.query.specialization;
    if (req.query.search) {
      const text = String(req.query.search).trim().slice(0, 50).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: text, $options: 'i' } },
        { specialization: { $regex: text, $options: 'i' } },
        { clinicAddress: { $regex: text, $options: 'i' } },
      ];
    }
    const doctors = await Doctor.find(filter).select(PUBLIC_FIELDS).sort({ name: 1 });
    const ids = doctors.map((d) => d._id);
    const ratings = await ratingsFor(ids);

    // Number of open future slots for each doctor
    const slotRows = await Slot.aggregate([
      { $match: { doctor: { $in: ids }, status: 'available', startAt: { $gt: new Date() } } },
      { $group: { _id: '$doctor', count: { $sum: 1 }, next: { $min: '$startAt' } } },
    ]);
    const slots = {};
    slotRows.forEach((s) => {
      slots[String(s._id)] = { count: s.count, next: s.next };
    });

    const result = doctors.map((d) => ({
      ...d.toJSON(),
      rating: ratings[String(d._id)] || { average: null, count: 0 },
      openSlots: slots[String(d._id)]?.count || 0,
      nextSlot: slots[String(d._id)]?.next || null,
    }));
    res.json({ success: true, doctors: result });
  } catch (error) {
    next(error);
  }
}

// GET /api/doctors/:id   - profile, reviews and open future slots
async function getDoctor(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: 'Doctor not found.' });
    const doctor = await Doctor.findOne({ _id: req.params.id, ...APPROVED_DOCTOR }).select(PUBLIC_FIELDS);
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found or not available.' });

    const [slots, reviews, ratings, myCompleted] = await Promise.all([
      Slot.find({ doctor: doctor._id, status: 'available', startAt: { $gt: new Date() } }).sort({ startAt: 1 }).limit(200),
      DoctorReview.find({ doctor: doctor._id }).populate('user', 'name').sort({ createdAt: -1 }).limit(50),
      ratingsFor([doctor._id]),
      // completed appointments of this user that have not been reviewed yet
      Appointment.find({ user: req.user._id, doctor: doctor._id, status: 'completed' }).select('_id startAt'),
    ]);
    const reviewed = await DoctorReview.find({ appointment: { $in: myCompleted.map((a) => a._id) } }).select('appointment');
    const reviewedIds = reviewed.map((r) => String(r.appointment));
    const reviewable = myCompleted.filter((a) => !reviewedIds.includes(String(a._id)));

    res.json({
      success: true,
      doctor: { ...doctor.toJSON(), rating: ratings[String(doctor._id)] || { average: null, count: 0 } },
      slots,
      reviews,
      reviewableAppointments: reviewable,
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/doctors/:id/reviews   body: { appointmentId, rating, comment }
async function addReview(req, res, next) {
  try {
    const errors = {};
    const rating = Number(req.body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) errors.rating = 'Please choose a rating from 1 to 5 stars.';
    const comment = String(req.body.comment || '').trim();
    if (comment.length > 500) errors.comment = 'Your review must be 500 characters or fewer.';
    if (!mongoose.isValidObjectId(req.body.appointmentId)) errors.appointmentId = 'Please choose the appointment you are reviewing.';
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });
    }

    const appointment = await Appointment.findOne({
      _id: req.body.appointmentId,
      user: req.user._id,
      doctor: req.params.id,
    });
    if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    if (appointment.status !== 'completed') {
      return res.status(400).json({ success: false, message: 'You can review a doctor only after a completed appointment.' });
    }
    const exists = await DoctorReview.exists({ appointment: appointment._id });
    if (exists) return res.status(409).json({ success: false, message: 'You have already reviewed this appointment.' });

    const review = await DoctorReview.create({ doctor: appointment.doctor, user: req.user._id, appointment: appointment._id, rating, comment });
    await notify(appointment.doctor, {
      type: 'appointment',
      title: 'New review',
      message: `${req.user.name} rated your consultation ${rating} out of 5.`,
      link: '/appointments',
    });
    res.status(201).json({ success: true, message: 'Thank you for your review.', review });
  } catch (error) {
    next(error);
  }
}

module.exports = { getDoctors, getDoctor, addReview, isApprovedDoctor };
