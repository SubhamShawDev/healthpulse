const User = require('../models/User');
const Doctor = require('../models/Doctor');

// Healthpulse keeps two kinds of accounts in two collections:
//   users   -> patients ("user") and the admin ("admin")
//   doctors -> doctors ("doctor")
// These helpers search both collections so the rest of the code stays simple.

// Finds an account by id in either collection (or returns null)
async function findAccountById(id) {
  return (await User.findById(id)) || (await Doctor.findById(id));
}

// Finds an account by email in either collection. withPassword = true is used at login.
async function findAccountByEmail(email, withPassword = false) {
  const clean = String(email).trim().toLowerCase();
  const userQuery = User.findOne({ email: clean });
  const doctorQuery = Doctor.findOne({ email: clean });
  if (withPassword) {
    userQuery.select('+password');
    doctorQuery.select('+password');
  }
  return (await userQuery) || (await doctorQuery);
}

// One email address may only be used by one account, whether user or doctor.
// exceptId lets a person keep their own email when they edit their profile.
async function isEmailTaken(email, exceptId = null) {
  const clean = String(email).trim().toLowerCase();
  const filter = exceptId ? { email: clean, _id: { $ne: exceptId } } : { email: clean };
  const [user, doctor] = await Promise.all([User.exists(filter), Doctor.exists(filter)]);
  return Boolean(user || doctor);
}

// Loads several people (users and/or doctors) by id, e.g. for a conversation list
async function findPeople(ids, fields) {
  const [users, doctors] = await Promise.all([
    User.find({ _id: { $in: ids } }).select(fields),
    Doctor.find({ _id: { $in: ids } }).select(fields),
  ]);
  return [...users, ...doctors];
}

// 'User' or 'Doctor' - which model an account document comes from.
// Saved next to references that can point to either (forum posts, reviews).
function modelNameOf(account) {
  return account.role === 'doctor' ? 'Doctor' : 'User';
}

module.exports = { findAccountById, findAccountByEmail, isEmailTaken, findPeople, modelNameOf };
