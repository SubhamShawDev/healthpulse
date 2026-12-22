const Appointment = require('../models/Appointment');

// Doctors are only "compatible" (visible and bookable) when an admin has approved them
function isApprovedDoctor(user) {
  return Boolean(user && user.role === 'doctor' && user.isActive && user.doctorProfile && user.doctorProfile.approvalStatus === 'approved');
}

// A user and a doctor may message, call and share records only when they have
// at least one appointment together that was not cancelled.
async function haveAppointment(userId, doctorId) {
  const found = await Appointment.exists({ user: userId, doctor: doctorId, status: { $ne: 'cancelled' } });
  return Boolean(found);
}

// Works for either side: returns true if these two people have a (non-cancelled) appointment
async function areCareContacts(personA, personB) {
  const found = await Appointment.exists({
    status: { $ne: 'cancelled' },
    $or: [
      { user: personA, doctor: personB },
      { user: personB, doctor: personA },
    ],
  });
  return Boolean(found);
}

module.exports = { isApprovedDoctor, haveAppointment, areCareContacts };
