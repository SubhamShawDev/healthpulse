const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { GENDERS, SPECIALIZATIONS, LIMITS } = require('../utils/validators');

// Extra details that only doctor accounts have.
// approvalStatus decides whether users can see and book this doctor (admin approves).
const doctorProfileSchema = new mongoose.Schema(
  {
    specialization: { type: String, enum: SPECIALIZATIONS, required: true },
    qualification: { type: String, trim: true, required: true, maxlength: 100 },
    experienceYears: { type: Number, min: 0, max: LIMITS.experienceYears.max, required: true },
    clinicAddress: { type: String, trim: true, required: true, maxlength: 200 },
    about: { type: String, trim: true, maxlength: 500, default: '' },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required.'], trim: true, maxlength: 50 },
    email: {
      type: String,
      required: [true, 'Email is required.'],
      unique: true, // MongoDB will never store two accounts with the same email
      lowercase: true,
      trim: true,
    },
    // select: false means the password hash is never returned unless we ask for it
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ['user', 'doctor', 'admin'], default: 'user' },
    isActive: { type: Boolean, default: true },

    // Personal health information (Story 1) - filled in by "user" accounts
    age: { type: Number, min: LIMITS.age.min, max: LIMITS.age.max },
    gender: { type: String, enum: GENDERS },
    height: { type: Number, min: LIMITS.height.min, max: LIMITS.height.max },
    weight: { type: Number, min: LIMITS.weight.min, max: LIMITS.weight.max },
    medicalConditions: { type: [String], default: [] },
    noKnownConditions: { type: Boolean, default: false },

    // Story 2: whether accepted friends and family can see this user's workouts
    shareWorkouts: { type: Boolean, default: true },
    // Story 4: personalised recommendations are only created after the user agrees
    adviceConsent: { type: Boolean, default: false },
    adviceConsentAt: { type: Date, default: null },
    // Story 6: library interests and the personal reading list
    interests: [{ type: String }],
    // Story 7: dashboard layout (visible widgets in order) and gamification
    dashboardWidgets: { type: [String], default: undefined },
    points: { type: Number, default: 0 },
    badges: [
      {
        key: { type: String, required: true },
        earnedAt: { type: Date, default: Date.now },
      },
    ],
    readingList: [
      {
        resource: { type: mongoose.Schema.Types.ObjectId, ref: 'Resource' },
        addedAt: { type: Date, default: Date.now },
        completed: { type: Boolean, default: false },
      },
    ],

    doctorProfile: { type: doctorProfileSchema, default: undefined },
  },
  { timestamps: true }
);

// Before saving, turn the plain password into a secure hash (only when it changed)
userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

// Compares a typed password with the stored hash during login
userSchema.methods.matchPassword = function matchPassword(enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

// Remove the password hash and internal fields whenever a user is sent as JSON
userSchema.set('toJSON', {
  transform(doc, ret) {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
