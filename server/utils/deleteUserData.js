const fs = require('fs');
const path = require('path');
const Workout = require('../models/Workout');
const Goal = require('../models/Goal');
const Connection = require('../models/Connection');
const Vital = require('../models/Vital');
const Reminder = require('../models/Reminder');
const Notification = require('../models/Notification');
const Recommendation = require('../models/Recommendation');
const Slot = require('../models/Slot');
const Appointment = require('../models/Appointment');
const Message = require('../models/Message');
const Document = require('../models/Document');
const DataShare = require('../models/DataShare');
const DoctorReview = require('../models/DoctorReview');
const Resource = require('../models/Resource');
const ForumPost = require('../models/ForumPost');
const { UPLOAD_DIR } = require('../controllers/documentController');
const { CHAT_DIR } = require('../middleware/uploadMiddleware');

// Removes everything that belongs to a user, so no orphaned data stays in MongoDB
// when the admin deletes an account. Each new story adds its collections here.
async function deleteUserData(userId) {
  // Story 2
  await Workout.deleteMany({ user: userId });
  await Workout.updateMany({}, { $pull: { cheers: { user: userId } } }); // their cheers on friends' workouts
  await Goal.deleteMany({ user: userId });
  await Connection.deleteMany({ $or: [{ requester: userId }, { recipient: userId }] });
  // Story 3
  await Vital.deleteMany({ user: userId });
  await Reminder.deleteMany({ user: userId });
  await Notification.deleteMany({ user: userId });
  // Story 4
  await Recommendation.deleteMany({ user: userId });
  // Story 5 - works for both users and doctors
  const futureBooked = await Appointment.find({ user: userId, status: 'booked', startAt: { $gt: new Date() } }).select('slot');
  await Slot.updateMany({ _id: { $in: futureBooked.map((a) => a.slot) } }, { status: 'available' }); // free the doctor's time
  await Slot.deleteMany({ doctor: userId });
  await Appointment.deleteMany({ $or: [{ user: userId }, { doctor: userId }] });
  const withFiles = await Message.find({ $or: [{ from: userId }, { to: userId }], 'attachment.storedName': { $exists: true } });
  withFiles.forEach((m) => fs.unlink(path.join(CHAT_DIR, m.attachment.storedName), () => {}));
  await Message.deleteMany({ $or: [{ from: userId }, { to: userId }] });
  await DataShare.deleteMany({ $or: [{ user: userId }, { doctor: userId }] });
  await DoctorReview.deleteMany({ $or: [{ user: userId }, { doctor: userId }] });
  const documents = await Document.find({ user: userId });
  documents.forEach((doc) => fs.unlink(path.join(UPLOAD_DIR, doc.storedName), () => {}));
  await Document.deleteMany({ user: userId });
  // Story 6: forum posts and replies, library reviews (ratings are recalculated)
  await ForumPost.deleteMany({ author: userId });
  await ForumPost.updateMany({}, { $pull: { replies: { author: userId } } });
  const reviewed = await Resource.find({ 'reviews.user': userId });
  for (const resource of reviewed) {
    resource.reviews = resource.reviews.filter((r) => String(r.user) !== String(userId));
    resource.updateRating();
    // eslint-disable-next-line no-await-in-loop
    await resource.save();
  }
}

module.exports = deleteUserData;
