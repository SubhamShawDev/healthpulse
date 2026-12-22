const Workout = require('../models/Workout');
const Connection = require('../models/Connection');
const User = require('../models/User');
const { ACTIVITY_TYPES, INTENSITIES, calculateCalories, validateWorkout } = require('../utils/fitness');
const { notify } = require('../utils/notify');
const { isValidDateString, toDate, toDateString, addDays, daysBetween, todayString } = require('../utils/dateUtils');

const SORT_OPTIONS = {
  date_desc: { date: -1, createdAt: -1 },
  date_asc: { date: 1, createdAt: 1 },
  calories_desc: { caloriesBurned: -1, date: -1 },
  duration_desc: { durationMinutes: -1, date: -1 },
};

// Builds the MongoDB filter from ?type=&intensity=&from=&to=
// Returns { filter, errors }
function buildFilter(userId, query) {
  const filter = { user: userId };
  const errors = {};

  if (query.type) {
    if (!ACTIVITY_TYPES.includes(query.type)) errors.type = 'Unknown activity type.';
    else filter.activityType = query.type;
  }
  if (query.intensity) {
    if (!INTENSITIES.includes(query.intensity)) errors.intensity = 'Unknown intensity.';
    else filter.intensity = query.intensity;
  }
  if (query.from && !isValidDateString(query.from)) errors.from = 'Please enter a valid "from" date.';
  if (query.to && !isValidDateString(query.to)) errors.to = 'Please enter a valid "to" date.';
  if (!errors.from && !errors.to && query.from && query.to && query.from > query.to) {
    errors.to = 'The "to" date must be on or after the "from" date.';
  }
  if (!errors.from && !errors.to && (query.from || query.to)) {
    filter.date = {};
    if (query.from) filter.date.$gte = toDate(query.from);
    if (query.to) filter.date.$lte = toDate(query.to);
  }

  return { filter, errors };
}

// The total minutes already logged on one day (optionally ignoring the workout being edited)
async function minutesLoggedOnDay(userId, date, excludeId) {
  const filter = { user: userId, date };
  if (excludeId) filter._id = { $ne: excludeId };
  const workouts = await Workout.find(filter).select('durationMinutes');
  return workouts.reduce((sum, w) => sum + w.durationMinutes, 0);
}

function dailyLimitMessage(alreadyLogged) {
  const remaining = 1440 - alreadyLogged;
  return `You have already logged ${alreadyLogged} minutes on this day. A day only has 1440 minutes, so this workout can be at most ${remaining} minutes.`;
}

// GET /api/workouts?type=&intensity=&from=&to=&sort=&page=&limit=
async function getWorkouts(req, res, next) {
  try {
    const { filter, errors } = buildFilter(req.user._id, req.query);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Please correct the filters.', errors });
    }

    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
    const sort = SORT_OPTIONS[req.query.sort] || SORT_OPTIONS.date_desc;

    const total = await Workout.countDocuments(filter);
    const workouts = await Workout.find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('cheers.user', 'name');

    res.json({ success: true, workouts, total, page, pages: Math.max(Math.ceil(total / limit), 1) });
  } catch (error) {
    next(error);
  }
}

// GET /api/workouts/stats?type=&intensity=&from=&to=
// Totals, a per-activity breakdown and a day-by-day series for the charts
async function getWorkoutStats(req, res, next) {
  try {
    const today = todayString();
    const query = { ...req.query };
    if (!query.to) query.to = today;
    if (!query.from) query.from = addDays(query.to, -29); // default: last 30 days

    const { filter, errors } = buildFilter(req.user._id, query);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Please correct the filters.', errors });
    }
    if (daysBetween(query.from, query.to) > 366) {
      return res.status(400).json({
        success: false,
        message: 'Please choose a date range of one year or less.',
        errors: { from: 'The date range can be at most one year.' },
      });
    }

    const workouts = await Workout.find(filter).sort({ date: 1 });

    // 1. Overall totals
    const totals = { workouts: workouts.length, minutes: 0, distanceKm: 0, calories: 0 };
    // 2. Totals per activity type
    const byActivityMap = {};
    // 3. One entry per day in the range (days with no workouts show 0)
    const dailyMap = {};
    const numberOfDays = daysBetween(query.from, query.to) + 1;
    for (let i = 0; i < numberOfDays; i += 1) {
      const day = addDays(query.from, i);
      dailyMap[day] = { date: day, minutes: 0, calories: 0, distanceKm: 0 };
    }

    workouts.forEach((w) => {
      totals.minutes += w.durationMinutes;
      totals.distanceKm += w.distanceKm || 0;
      totals.calories += w.caloriesBurned;

      if (!byActivityMap[w.activityType]) {
        byActivityMap[w.activityType] = { activityType: w.activityType, count: 0, minutes: 0, calories: 0, distanceKm: 0 };
      }
      const a = byActivityMap[w.activityType];
      a.count += 1;
      a.minutes += w.durationMinutes;
      a.calories += w.caloriesBurned;
      a.distanceKm += w.distanceKm || 0;

      const day = dailyMap[toDateString(w.date)];
      if (day) {
        day.minutes += w.durationMinutes;
        day.calories += w.caloriesBurned;
        day.distanceKm += w.distanceKm || 0;
      }
    });

    // Round distances to avoid values like 12.300000000000001
    const round = (n) => Math.round(n * 100) / 100;
    totals.distanceKm = round(totals.distanceKm);
    const byActivity = Object.values(byActivityMap)
      .map((a) => ({ ...a, distanceKm: round(a.distanceKm) }))
      .sort((a, b) => b.minutes - a.minutes);
    const daily = Object.values(dailyMap).map((d) => ({ ...d, distanceKm: round(d.distanceKm) }));

    // Latest encouragement messages from friends on any of my workouts
    const cheeredWorkouts = await Workout.find({ user: req.user._id, 'cheers.0': { $exists: true } })
      .select('activityType date cheers')
      .populate('cheers.user', 'name');
    const recentCheers = [];
    cheeredWorkouts.forEach((w) => {
      w.cheers.forEach((c) => {
        recentCheers.push({
          _id: c._id,
          from: c.user ? c.user.name : 'A former friend',
          message: c.message,
          createdAt: c.createdAt,
          workout: { _id: w._id, activityType: w.activityType, date: w.date },
        });
      });
    });
    recentCheers.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.json({
      success: true,
      range: { from: query.from, to: query.to },
      totals,
      byActivity,
      daily,
      recentCheers: recentCheers.slice(0, 5),
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/workouts
async function createWorkout(req, res, next) {
  try {
    const { errors, values } = validateWorkout(req.body);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });
    }

    const alreadyLogged = await minutesLoggedOnDay(req.user._id, values.date);
    if (alreadyLogged + values.durationMinutes > 1440) {
      const message = dailyLimitMessage(alreadyLogged);
      return res.status(400).json({ success: false, message, errors: { durationMinutes: message } });
    }

    // Calories are calculated here, on the server, from the user's current weight
    const weight = req.user.weight;
    const workout = await Workout.create({
      user: req.user._id,
      activityType: values.activityType,
      date: values.date,
      durationMinutes: values.durationMinutes,
      distanceKm: values.distanceKm,
      intensity: values.intensity,
      notes: values.notes,
      weightUsedKg: weight,
      caloriesBurned: calculateCalories(values.activityType, values.intensity, values.durationMinutes, weight),
    });

    res.status(201).json({
      success: true,
      message: `${workout.activityType} workout logged. You burned about ${workout.caloriesBurned} kcal.`,
      workout,
    });
  } catch (error) {
    next(error);
  }
}

// PUT /api/workouts/:id
async function updateWorkout(req, res, next) {
  try {
    // Only the owner can edit - searching by both id and user guarantees that
    const workout = await Workout.findOne({ _id: req.params.id, user: req.user._id });
    if (!workout) return res.status(404).json({ success: false, message: 'Workout not found.' });

    const { errors, values } = validateWorkout(req.body);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });
    }

    const alreadyLogged = await minutesLoggedOnDay(req.user._id, values.date, workout._id);
    if (alreadyLogged + values.durationMinutes > 1440) {
      const message = dailyLimitMessage(alreadyLogged);
      return res.status(400).json({ success: false, message, errors: { durationMinutes: message } });
    }

    workout.activityType = values.activityType;
    workout.date = values.date;
    workout.durationMinutes = values.durationMinutes;
    workout.distanceKm = values.distanceKm;
    workout.intensity = values.intensity;
    workout.notes = values.notes;
    workout.weightUsedKg = req.user.weight;
    workout.caloriesBurned = calculateCalories(values.activityType, values.intensity, values.durationMinutes, req.user.weight);
    await workout.save();
    await workout.populate('cheers.user', 'name');

    res.json({ success: true, message: 'Workout updated successfully.', workout });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/workouts/:id
async function deleteWorkout(req, res, next) {
  try {
    const workout = await Workout.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!workout) return res.status(404).json({ success: false, message: 'Workout not found.' });
    res.json({ success: true, message: 'Workout deleted.' });
  } catch (error) {
    next(error);
  }
}

// POST /api/workouts/:id/cheers   body: { message }
// A friend sends encouragement on one of your workouts
async function cheerWorkout(req, res, next) {
  try {
    const message = String(req.body.message || '').trim();
    if (!message) {
      return res.status(400).json({ success: false, message: 'Please write a message.', errors: { message: 'Please write a message.' } });
    }
    if (message.length > 200) {
      return res
        .status(400)
        .json({ success: false, message: 'Messages must be 200 characters or fewer.', errors: { message: 'Messages must be 200 characters or fewer.' } });
    }

    const workout = await Workout.findById(req.params.id);
    if (!workout) return res.status(404).json({ success: false, message: 'Workout not found.' });
    if (workout.user.equals(req.user._id)) {
      return res.status(400).json({ success: false, message: 'You cannot cheer your own workout.' });
    }

    // Only accepted friends / family of the owner may cheer
    const connection = await Connection.findOne({
      status: 'accepted',
      $or: [
        { requester: req.user._id, recipient: workout.user },
        { requester: workout.user, recipient: req.user._id },
      ],
    });
    const owner = await User.findById(workout.user);
    if (!connection || !owner || !owner.shareWorkouts) {
      return res.status(403).json({ success: false, message: 'You can only cheer workouts that a friend has shared with you.' });
    }

    workout.cheers.push({ user: req.user._id, message });
    await workout.save();
    await notify(owner._id, {
      type: 'cheer',
      title: `${req.user.name} cheered your workout`,
      message: `"${message}" - on your ${workout.activityType.toLowerCase()} workout.`,
      link: '/fitness',
    });
    await workout.populate('cheers.user', 'name');

    res.status(201).json({ success: true, message: `Your encouragement was sent to ${owner.name}.`, workout });
  } catch (error) {
    next(error);
  }
}

module.exports = { getWorkouts, getWorkoutStats, createWorkout, updateWorkout, deleteWorkout, cheerWorkout };
