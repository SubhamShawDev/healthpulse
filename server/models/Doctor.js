const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { SPECIALIZATIONS, LIMITS } = require('../utils/validators');

// Doctor accounts are stored in their own "doctors" collection.
// Patients and the admin are stored in the "users" collection (see User.js).
const doctorSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required.'], trim: true, maxlength: 50 },
    email: {
      type: String,
      required: [true, 'Email is required.'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    // select: false means the password hash is never returned unless we ask for it
    password: { type: String, required: true, select: false },
    // Always "doctor". Kept as a field so the frontend and the authorize() middleware
    // can check req.user.role the same way for every kind of account.
    role: { type: String, enum: ['doctor'], default: 'doctor', immutable: true },
    isActive: { type: Boolean, default: true },

    // Professional details
    specialization: { type: String, enum: SPECIALIZATIONS, required: true },
    qualification: { type: String, trim: true, required: true, maxlength: 100 },
    experienceYears: { type: Number, min: 0, max: LIMITS.experienceYears.max, required: true },
    clinicAddress: { type: String, trim: true, required: true, maxlength: 200 },
    about: { type: String, trim: true, maxlength: 500, default: '' },

    // Users can only see and book doctors that the admin has approved
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },

    // Story 6: doctors can also use the health library
    interests: [{ type: String }],
    readingList: [
      {
        resource: { type: mongoose.Schema.Types.ObjectId, ref: 'Resource' },
        addedAt: { type: Date, default: Date.now },
        completed: { type: Boolean, default: false },
      },
    ],
  },
  { timestamps: true }
);

// Before saving, turn the plain password into a secure hash (only when it changed)
doctorSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

// Compares a typed password with the stored hash during login
doctorSchema.methods.matchPassword = function matchPassword(enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

// Remove the password hash whenever a doctor is sent as JSON
doctorSchema.set('toJSON', {
  transform(doc, ret) {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Doctor', doctorSchema);
