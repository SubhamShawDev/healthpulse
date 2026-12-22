const Workout = require('../models/Workout');
const Goal = require('../models/Goal');
const Connection = require('../models/Connection');
const Vital = require('../models/Vital');
const Reminder = require('../models/Reminder');
const Notification = require('../models/Notification');
const Recommendation = require('../models/Recommendation');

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
}

module.exports = deleteUserData;
