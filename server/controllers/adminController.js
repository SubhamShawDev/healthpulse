const User = require('../models/User');
const Doctor = require('../models/Doctor');
const { findAccountById } = require('../utils/accounts');
const { notify } = require('../utils/notify');
const deleteUserData = require('../utils/deleteUserData');

// Makes user-typed search text safe to use inside a regular expression
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// GET /api/admin/users?role=doctor&approval=pending&search=ravi
async function getUsers(req, res, next) {
  try {
    const { role, approval, search } = req.query;

    // Search text is matched against name and email in both collections
    const searchFilter = {};
    if (search && search.trim()) {
      const pattern = new RegExp(escapeRegex(search.trim()), 'i');
      searchFilter.$or = [{ name: pattern }, { email: pattern }];
    }

    // Which collections to read: patients come from "users", doctors from "doctors".
    // The admin manages users and doctors, not other admins.
    const approvalFilter = ['pending', 'approved', 'rejected'].includes(approval);
    const wantUsers = !approvalFilter && role !== 'doctor';
    const wantDoctors = role !== 'user';

    const doctorFilter = approvalFilter ? { ...searchFilter, approvalStatus: approval } : searchFilter;
    const [patients, doctors] = await Promise.all([
      wantUsers ? User.find({ ...searchFilter, role: 'user' }) : [],
      wantDoctors ? Doctor.find(doctorFilter) : [],
    ]);

    // Newest accounts first
    const users = [...patients, ...doctors].sort((a, b) => b.createdAt - a.createdAt);
    const pendingDoctors = await Doctor.countDocuments({ approvalStatus: 'pending' });

    res.json({ success: true, count: users.length, pendingDoctors, users });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/admin/users/:id/status   body: { isActive: true | false }
async function updateUserStatus(req, res, next) {
  try {
    if (typeof req.body.isActive !== 'boolean') {
      return res.status(400).json({ success: false, message: 'isActive must be true or false.' });
    }

    const user = await findAccountById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (user.role === 'admin') {
      return res.status(400).json({ success: false, message: 'Admin accounts cannot be deactivated.' });
    }

    user.isActive = req.body.isActive;
    await user.save();

    const action = user.isActive ? 'activated' : 'deactivated';
    res.json({ success: true, message: `${user.name}'s account has been ${action}.`, user });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/admin/doctors/:id/approval   body: { status: 'approved' | 'rejected' | 'pending' }
async function updateDoctorApproval(req, res, next) {
  try {
    const { status } = req.body;
    if (!['approved', 'rejected', 'pending'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status must be approved, rejected or pending.' });
    }

    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Doctor not found.' });
    }

    doctor.approvalStatus = status;
    await doctor.save();
    await notify(doctor._id, {
      type: 'system',
      title: status === 'approved' ? 'Your doctor account is approved' : 'Doctor account update',
      message: status === 'approved'
        ? 'Patients can now find you in the directory. Open your first time slots to start receiving bookings.'
        : `Your doctor account has been marked as ${status}. Please contact the administrator for details.`,
      link: status === 'approved' ? '/doctor/slots' : '/profile',
    });

    res.json({ success: true, message: `Dr. ${doctor.name} has been marked as ${status}.`, user: doctor });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/admin/users/:id
async function deleteUser(req, res, next) {
  try {
    const user = await findAccountById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    if (user.role === 'admin') {
      return res.status(400).json({ success: false, message: 'Admin accounts cannot be deleted.' });
    }

    await deleteUserData(user._id); // remove their workouts, goals, connections, etc.
    await user.deleteOne();
    res.json({ success: true, message: `${user.name}'s account has been deleted.` });
  } catch (error) {
    next(error);
  }
}

module.exports = { getUsers, updateUserStatus, updateDoctorApproval, deleteUser };
