const mongoose = require('mongoose');
const DataShare = require('../models/DataShare');
const { DATA_TYPES } = require('../models/DataShare');
const Document = require('../models/Document');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Vital = require('../models/Vital');
const Workout = require('../models/Workout');
const Appointment = require('../models/Appointment');
const { haveAppointment } = require('../utils/care');
const { notify } = require('../utils/notify');

// ---------------- User side ----------------

// GET /api/shares   - what I share with which doctor, plus the doctors I can share with
async function getMyShares(req, res, next) {
  try {
    const shares = await DataShare.find({ user: req.user._id })
      .populate('doctor', 'name specialization')
      .populate('documents', 'title originalName');
    const doctorIds = await Appointment.distinct('doctor', { user: req.user._id, status: { $ne: 'cancelled' } });
    const doctors = await Doctor.find({ _id: { $in: doctorIds } }).select('name specialization');
    res.json({ success: true, shares, doctors });
  } catch (error) {
    next(error);
  }
}

// PUT /api/shares/:doctorId   body: { dataTypes: [...], documentIds: [...], note }
// Creates or updates the share with one doctor (only doctors you have an appointment with).
async function saveShare(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.doctorId)) return res.status(404).json({ success: false, message: 'Doctor not found.' });
    if (!(await haveAppointment(req.user._id, req.params.doctorId))) {
      return res.status(403).json({ success: false, message: 'You can share records only with doctors you have booked an appointment with.' });
    }

    const errors = {};
    const dataTypes = Array.isArray(req.body.dataTypes) ? [...new Set(req.body.dataTypes)] : [];
    const documentIds = Array.isArray(req.body.documentIds) ? [...new Set(req.body.documentIds.map(String))] : [];
    const note = String(req.body.note || '').trim();
    if (dataTypes.some((t) => !DATA_TYPES.includes(t))) errors.dataTypes = 'Unknown data type.';
    if (dataTypes.length === 0 && documentIds.length === 0) errors.dataTypes = 'Please choose at least one item to share.';
    if (note.length > 500) errors.note = 'The note must be 500 characters or fewer.';
    if (documentIds.some((id) => !mongoose.isValidObjectId(id))) errors.documentIds = 'Invalid document.';
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });
    }
    // Only the user's own documents can be shared
    const ownDocs = await Document.countDocuments({ _id: { $in: documentIds }, user: req.user._id });
    if (ownDocs !== documentIds.length) {
      return res.status(400).json({ success: false, message: 'One or more documents were not found.', errors: { documentIds: 'One or more documents were not found.' } });
    }

    const share = await DataShare.findOneAndUpdate(
      { user: req.user._id, doctor: req.params.doctorId },
      { dataTypes, documents: documentIds, note, active: true },
      { new: true, upsert: true, runValidators: true }
    );
    await notify(req.params.doctorId, {
      type: 'record_share',
      title: 'Health records shared with you',
      message: `${req.user.name} shared health records with you.`,
      link: `/doctor/patients/${req.user._id}`,
    });
    res.json({ success: true, message: 'Your records are now shared with the doctor.', share });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/shares/:doctorId   - revoke access immediately
async function revokeShare(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.doctorId)) return res.status(404).json({ success: false, message: 'Share not found.' });
    const share = await DataShare.findOneAndUpdate(
      { user: req.user._id, doctor: req.params.doctorId, active: true },
      { active: false },
      { new: true }
    );
    if (!share) return res.status(404).json({ success: false, message: 'You are not sharing records with this doctor.' });
    res.json({ success: true, message: 'Access revoked. The doctor can no longer see your records.' });
  } catch (error) {
    next(error);
  }
}

// ---------------- Doctor side ----------------

// GET /api/shares/patients   - patients who currently share records with me
async function getPatients(req, res, next) {
  try {
    const shares = await DataShare.find({ doctor: req.user._id, active: true })
      .populate('user', 'name email age gender')
      .sort({ updatedAt: -1 });
    res.json({
      success: true,
      patients: shares.filter((s) => s.user).map((s) => ({
        user: s.user,
        dataTypes: s.dataTypes,
        documentCount: s.documents.length,
        note: s.note,
        updatedAt: s.updatedAt,
      })),
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/shares/patients/:userId   - only the data the patient chose to share
async function getPatientRecords(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.userId)) return res.status(404).json({ success: false, message: 'Patient not found.' });
    const share = await DataShare.findOne({ user: req.params.userId, doctor: req.user._id, active: true }).populate('documents');
    if (!share) return res.status(403).json({ success: false, message: 'This patient is not sharing records with you.' });

    const patient = await User.findById(req.params.userId);
    if (!patient) return res.status(404).json({ success: false, message: 'Patient not found.' });

    const records = { sharedTypes: share.dataTypes, note: share.note, sharedAt: share.updatedAt };
    records.patient = { _id: patient._id, name: patient.name };
    if (share.dataTypes.includes('profile')) {
      records.profile = {
        age: patient.age,
        gender: patient.gender,
        height: patient.height,
        weight: patient.weight,
        medicalConditions: patient.medicalConditions,
        noKnownConditions: patient.noKnownConditions,
      };
    }
    if (share.dataTypes.includes('vitals')) {
      records.vitals = await Vital.find({ user: patient._id }).sort({ recordedAt: -1 }).limit(100);
    }
    if (share.dataTypes.includes('workouts')) {
      records.workouts = await Workout.find({ user: patient._id }).sort({ date: -1 }).limit(50)
        .select('activityType date durationMinutes distanceKm intensity caloriesBurned');
    }
    records.documents = share.documents.map((d) => ({
      _id: d._id, title: d.title, description: d.description, originalName: d.originalName, mimeType: d.mimeType, size: d.size, createdAt: d.createdAt,
    }));
    records.appointments = await Appointment.find({ user: patient._id, doctor: req.user._id }).sort({ startAt: -1 })
      .select('startAt mode status reason doctorNotes');

    res.json({ success: true, records });
  } catch (error) {
    next(error);
  }
}

module.exports = { getMyShares, saveShare, revokeShare, getPatients, getPatientRecords };
