const User = require('../models/User');
const {
  validateName,
  validateEmail,
  validatePersonalInfo,
  validateDoctorInfo,
  cleanConditions,
} = require('../utils/validators');

// GET /api/profile - the logged-in user's own profile
async function getProfile(req, res) {
  res.json({ success: true, user: req.user });
}

// PUT /api/profile - save changes made with the Edit / Save buttons
async function updateProfile(req, res, next) {
  try {
    const data = req.body;
    const user = req.user;

    // 1. Validate. Which fields are required depends on the role.
    let errors = {};
    const nameError = validateName(data.name);
    if (nameError) errors.name = nameError;
    const emailError = validateEmail(data.email);
    if (emailError) errors.email = emailError;

    if (user.role === 'user') errors = { ...errors, ...validatePersonalInfo(data) };
    if (user.role === 'doctor') errors = { ...errors, ...validateDoctorInfo(data) };

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });
    }

    // 2. If the email is changing, make sure nobody else already uses it
    const email = data.email.trim().toLowerCase();
    if (email !== user.email) {
      const taken = await User.findOne({ email, _id: { $ne: user._id } });
      if (taken) {
        return res.status(409).json({
          success: false,
          message: 'An account with this email already exists.',
          errors: { email: 'This email is already used by another account.' },
        });
      }
    }

    // 3. Copy only the allowed fields. Role, password and status can never be changed here.
    user.name = data.name.trim();
    user.email = email;

    if (user.role === 'user') {
      user.age = Number(data.age);
      user.gender = data.gender;
      user.height = Number(data.height);
      user.weight = Number(data.weight);
      user.medicalConditions = cleanConditions(data.medicalConditions);
      user.noKnownConditions = data.noKnownConditions === true;
    }

    if (user.role === 'doctor') {
      user.doctorProfile.specialization = data.specialization;
      user.doctorProfile.qualification = data.qualification.trim();
      user.doctorProfile.experienceYears = Number(data.experienceYears);
      user.doctorProfile.clinicAddress = data.clinicAddress.trim();
      user.doctorProfile.about = (data.about || '').trim();
    }

    await user.save();
    res.json({ success: true, message: 'Your profile has been saved successfully.', user });
  } catch (error) {
    next(error);
  }
}

// PUT /api/profile/sharing   body: { shareWorkouts: true | false }
// Story 2: lets a user decide whether friends and family can see their workouts
async function updateSharing(req, res, next) {
  try {
    if (typeof req.body.shareWorkouts !== 'boolean') {
      return res.status(400).json({ success: false, message: 'shareWorkouts must be true or false.' });
    }
    req.user.shareWorkouts = req.body.shareWorkouts;
    await req.user.save();
    const message = req.user.shareWorkouts
      ? 'Your friends and family can now see your workouts.'
      : 'Your workouts are now private.';
    res.json({ success: true, message, user: req.user });
  } catch (error) {
    next(error);
  }
}

module.exports = { getProfile, updateProfile, updateSharing };
