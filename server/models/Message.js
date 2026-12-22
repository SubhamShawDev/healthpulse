const mongoose = require('mongoose');

// A secure chat message between a user and a doctor they have an appointment with
const messageSchema = new mongoose.Schema(
  {
    // from / to are the ids of a user or a doctor (one side is always a doctor)
    from: { type: mongoose.Schema.Types.ObjectId, required: true },
    to: { type: mongoose.Schema.Types.ObjectId, required: true },
    text: { type: String, required: true, trim: true, maxlength: 2000 },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

messageSchema.index({ from: 1, to: 1, createdAt: -1 });
messageSchema.index({ to: 1, read: 1 });

module.exports = mongoose.model('Message', messageSchema);
