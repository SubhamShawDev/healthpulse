const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const { findAccountByEmail, isEmailTaken } = require('../utils/accounts');
const { validateRegistration, validateEmail, cleanConditions } = require('../utils/validators');

// Creates a login token that contains the user's id
function createToken(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

// POST /api/auth/register
async function register(req, res, next) {
  try {
    const data = req.body;

    // 1. Validate every field (returns an object like { age: 'Age is required.' })
    const errors = validateRegistration(data);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });
    }

    // 2. One account per email address (checked in both the users and doctors collections)
    const email = data.email.trim().toLowerCase();
    if (await isEmailTaken(email)) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists.',
        errors: { email: 'An account with this email already exists. Please log in instead.' },
      });
    }

    // 3. Create the account. Only "user" and "doctor" can register - never "admin".
    //    Patients are saved in the users collection, doctors in the doctors collection.
    let user;
    if (data.role === 'doctor') {
      user = await Doctor.create({
        name: data.name.trim(),
        email,
        password: data.password,
        specialization: data.specialization,
        qualification: data.qualification.trim(),
        experienceYears: Number(data.experienceYears),
        clinicAddress: data.clinicAddress.trim(),
        about: (data.about || '').trim(),
        approvalStatus: 'pending', // an admin must approve every new doctor
      });
    } else {
      user = await User.create({
        name: data.name.trim(),
        email,
        password: data.password,
        role: 'user',
        age: Number(data.age),
        gender: data.gender,
        height: Number(data.height),
        weight: Number(data.weight),
        medicalConditions: cleanConditions(data.medicalConditions),
        noKnownConditions: data.noKnownConditions === true,
      });
    }

    const message =
      user.role === 'doctor'
        ? 'Registration successful. Your doctor account is waiting for admin approval.'
        : 'Registration successful. Welcome to Healthpulse!';

    res.status(201).json({ success: true, message, token: createToken(user._id), user });
  } catch (error) {
    next(error);
  }
}

// POST /api/auth/login
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const errors = {};
    const emailError = validateEmail(email);
    if (emailError) errors.email = emailError;
    if (!password) errors.password = 'Password is required.';
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });
    }

    // Look in both collections. We asked the schemas to hide the password, so request it here.
    const user = await findAccountByEmail(email, true);

    // Same message for "no such email" and "wrong password" so attackers cannot guess emails
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    if (!user.isActive) {
      return res
        .status(403)
        .json({ success: false, message: 'Your account has been deactivated. Please contact the administrator.' });
    }

    res.json({ success: true, message: `Welcome back, ${user.name}!`, token: createToken(user._id), user });
  } catch (error) {
    next(error);
  }
}

// GET /api/auth/me - returns the currently logged-in user (used when the page reloads)
async function getMe(req, res) {
  res.json({ success: true, user: req.user });
}

module.exports = { register, login, getMe };
