const mongoose = require('mongoose');

// A friend / family connection between two users.
// requester sends the request, recipient accepts it (status becomes "accepted").
const connectionSchema = new mongoose.Schema(
  {
    requester: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    relationship: { type: String, enum: ['Friend', 'Family'], default: 'Friend' },
    status: { type: String, enum: ['pending', 'accepted'], default: 'pending' },
  },
  { timestamps: true }
);

// The same pair can only have one connection
connectionSchema.index({ requester: 1, recipient: 1 }, { unique: true });

module.exports = mongoose.model('Connection', connectionSchema);
