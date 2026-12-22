const Connection = require('../models/Connection');
const User = require('../models/User');
const Workout = require('../models/Workout');
const { validateEmail } = require('../utils/validators');
const { notify } = require('../utils/notify');
const { toDate, todayString, addDays } = require('../utils/dateUtils');

// Finds an accepted connection between two users (in either direction)
function findAcceptedConnection(userA, userB) {
  return Connection.findOne({
    status: 'accepted',
    $or: [
      { requester: userA, recipient: userB },
      { requester: userB, recipient: userA },
    ],
  });
}

// GET /api/connections - my friends, requests I received and requests I sent
async function getConnections(req, res, next) {
  try {
    const me = req.user._id;
    const connections = await Connection.find({ $or: [{ requester: me }, { recipient: me }] })
      .populate('requester', 'name email isActive')
      .populate('recipient', 'name email isActive')
      .sort({ updatedAt: -1 });

    const friends = [];
    const incoming = [];
    const outgoing = [];

    connections.forEach((c) => {
      // If an account was deleted, its side of the connection is null - skip it
      if (!c.requester || !c.recipient) return;
      const iAmRequester = c.requester._id.equals(me);
      const other = iAmRequester ? c.recipient : c.requester;
      const item = {
        _id: c._id,
        relationship: c.relationship,
        since: c.updatedAt,
        person: { _id: other._id, name: other.name, email: other.email },
      };

      if (c.status === 'accepted') friends.push(item);
      else if (iAmRequester) outgoing.push(item);
      else incoming.push(item);
    });

    res.json({ success: true, friends, incoming, outgoing, shareWorkouts: req.user.shareWorkouts });
  } catch (error) {
    next(error);
  }
}

// POST /api/connections   body: { email, relationship }
async function sendRequest(req, res, next) {
  try {
    const errors = {};
    const emailError = validateEmail(req.body.email);
    if (emailError) errors.email = emailError;
    const relationship = req.body.relationship || 'Friend';
    if (!['Friend', 'Family'].includes(relationship)) errors.relationship = 'Choose Friend or Family.';
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });
    }

    const email = req.body.email.trim().toLowerCase();
    if (email === req.user.email) {
      return res
        .status(400)
        .json({ success: false, message: 'You cannot add yourself.', errors: { email: 'You cannot add yourself.' } });
    }

    // Only active "user" accounts can be friends (not doctors or the admin)
    const other = await User.findOne({ email, role: 'user', isActive: true });
    if (!other) {
      const message = 'No Healthpulse user was found with this email address.';
      return res.status(404).json({ success: false, message, errors: { email: message } });
    }

    const existing = await Connection.findOne({
      $or: [
        { requester: req.user._id, recipient: other._id },
        { requester: other._id, recipient: req.user._id },
      ],
    });
    if (existing) {
      let message = `You are already connected with ${other.name}.`;
      if (existing.status === 'pending' && existing.requester.equals(req.user._id)) {
        message = `You have already sent a request to ${other.name}.`;
      } else if (existing.status === 'pending') {
        message = `${other.name} has already sent you a request. Accept it below.`;
      }
      return res.status(409).json({ success: false, message, errors: { email: message } });
    }

    await Connection.create({ requester: req.user._id, recipient: other._id, relationship });
    await notify(other._id, {
      type: 'friend_request',
      title: 'New connection request',
      message: `${req.user.name} wants to connect with you as ${relationship.toLowerCase()}.`,
      link: '/friends',
    });
    res.status(201).json({ success: true, message: `Request sent to ${other.name}.` });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/connections/:id/accept - only the person who received the request can accept it
async function acceptRequest(req, res, next) {
  try {
    const connection = await Connection.findOne({ _id: req.params.id, recipient: req.user._id, status: 'pending' }).populate(
      'requester',
      'name'
    );
    if (!connection) return res.status(404).json({ success: false, message: 'Request not found.' });

    connection.status = 'accepted';
    await connection.save();
    if (connection.requester) {
      await notify(connection.requester._id, {
        type: 'friend_accepted',
        title: 'Request accepted',
        message: `${req.user.name} accepted your connection request.`,
        link: '/friends',
      });
    }
    const name = connection.requester ? connection.requester.name : 'your new connection';
    res.json({ success: true, message: `You are now connected with ${name}.` });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/connections/:id - decline a request, cancel my request, or remove a friend
async function removeConnection(req, res, next) {
  try {
    const connection = await Connection.findOneAndDelete({
      _id: req.params.id,
      $or: [{ requester: req.user._id }, { recipient: req.user._id }],
    });
    if (!connection) return res.status(404).json({ success: false, message: 'Connection not found.' });

    let message = 'Connection removed.';
    if (connection.status === 'pending') {
      message = connection.requester.equals(req.user._id) ? 'Request cancelled.' : 'Request declined.';
    }
    res.json({ success: true, message });
  } catch (error) {
    next(error);
  }
}

// GET /api/connections/friends/:friendId/activity - a friend's shared workout summary
async function getFriendActivity(req, res, next) {
  try {
    const friend = await User.findOne({ _id: req.params.friendId, role: 'user', isActive: true });
    if (!friend) return res.status(404).json({ success: false, message: 'This person could not be found.' });

    const connection = await findAcceptedConnection(req.user._id, friend._id);
    if (!connection) {
      return res.status(403).json({ success: false, message: 'You can only view the activity of your friends and family.' });
    }
    if (!friend.shareWorkouts) {
      return res.status(403).json({ success: false, message: `${friend.name} has chosen not to share their workouts.` });
    }

    const today = todayString();
    const weekStart = toDate(addDays(today, -6));
    const monthStart = toDate(addDays(today, -29));

    const recentWorkouts = await Workout.find({ user: friend._id, date: { $gte: monthStart } })
      .sort({ date: -1, createdAt: -1 })
      .limit(10)
      .select('-notes -weightUsedKg') // personal notes stay private
      .populate('cheers.user', 'name');

    const summarise = (workouts) => ({
      workouts: workouts.length,
      minutes: workouts.reduce((s, w) => s + w.durationMinutes, 0),
      distanceKm: Math.round(workouts.reduce((s, w) => s + (w.distanceKm || 0), 0) * 100) / 100,
      calories: workouts.reduce((s, w) => s + w.caloriesBurned, 0),
    });

    const monthWorkouts = await Workout.find({ user: friend._id, date: { $gte: monthStart } }).select(
      'durationMinutes distanceKm caloriesBurned date'
    );
    const weekWorkouts = monthWorkouts.filter((w) => w.date >= weekStart);

    res.json({
      success: true,
      friend: { _id: friend._id, name: friend.name, relationship: connection.relationship },
      last7Days: summarise(weekWorkouts),
      last30Days: summarise(monthWorkouts),
      recentWorkouts,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { getConnections, sendRequest, acceptRequest, removeConnection, getFriendActivity };
