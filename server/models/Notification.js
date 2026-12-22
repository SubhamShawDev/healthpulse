const mongoose = require('mongoose');

// In-app notifications shown under the bell icon in the navbar.
// Created by the server for alerts, reminders, friend requests, appointments, messages, etc.
const notificationSchema = new mongoose.Schema(
  {
    // The id of the user, doctor or admin who receives the notification
    user: { type: mongoose.Schema.Types.ObjectId, required: true },
    type: {
      type: String,
      enum: [
        'vital_alert',
        'reminder',
        'friend_request',
        'friend_accepted',
        'cheer',
        'appointment',
        'message',
        'record_share',
        'recommendation',
        'forum',
        'badge',
        'system',
      ],
      required: true,
    },
    title: { type: String, required: true, maxlength: 120 },
    message: { type: String, required: true, maxlength: 500 },
    link: { type: String, default: '' }, // page to open when the notification is clicked
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
