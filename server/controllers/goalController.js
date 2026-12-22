const Goal = require('../models/Goal');
const Workout = require('../models/Workout');
const { validateGoal, DISTANCE_ACTIVITIES } = require('../utils/fitness');
const { toDateString, todayString, daysBetween } = require('../utils/dateUtils');

// Builds a friendly title such as "Run 50 km" when the user did not type one
function defaultTitle(goal) {
  const activity = goal.activityType === 'Any' ? 'Exercise' : goal.activityType;
  if (goal.targetType === 'distance') return `${activity}: ${goal.targetValue} km`;
  return `${activity}: ${goal.targetValue} minutes`;
}

// Works out how far the user has got with one goal, using their real workouts
async function withProgress(goal) {
  const filter = {
    user: goal.user,
    date: { $gte: goal.startDate, $lte: goal.endDate },
  };
  if (goal.activityType !== 'Any') filter.activityType = goal.activityType;
  else if (goal.targetType === 'distance') filter.activityType = { $in: DISTANCE_ACTIVITIES };

  const workouts = await Workout.find(filter).select('durationMinutes distanceKm');
  const field = goal.targetType === 'distance' ? 'distanceKm' : 'durationMinutes';
  const achieved = Math.round(workouts.reduce((sum, w) => sum + (w[field] || 0), 0) * 100) / 100;
  const percent = Math.min(Math.round((achieved / goal.targetValue) * 100), 100);

  const today = todayString();
  const start = toDateString(goal.startDate);
  const end = toDateString(goal.endDate);
  let status = 'active';
  if (achieved >= goal.targetValue) status = 'completed';
  else if (start > today) status = 'upcoming';
  else if (end < today) status = 'expired';

  return {
    ...goal.toObject(),
    title: goal.title || defaultTitle(goal),
    progress: {
      achieved,
      percent,
      remaining: Math.max(Math.round((goal.targetValue - achieved) * 100) / 100, 0),
      workoutsCounted: workouts.length,
      daysLeft: status === 'active' ? daysBetween(today, end) : 0,
      status,
    },
  };
}

// GET /api/goals?status=active|upcoming|completed|expired
async function getGoals(req, res, next) {
  try {
    const goals = await Goal.find({ user: req.user._id }).sort({ endDate: 1 });
    let result = await Promise.all(goals.map(withProgress));

    const { status } = req.query;
    if (['active', 'upcoming', 'completed', 'expired'].includes(status)) {
      result = result.filter((g) => g.progress.status === status);
    }

    res.json({ success: true, goals: result });
  } catch (error) {
    next(error);
  }
}

// POST /api/goals
async function createGoal(req, res, next) {
  try {
    const { errors, values } = validateGoal(req.body);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });
    }

    const goal = await Goal.create({ ...values, user: req.user._id });
    res.status(201).json({ success: true, message: 'Goal created. Good luck!', goal: await withProgress(goal) });
  } catch (error) {
    next(error);
  }
}

// PUT /api/goals/:id
async function updateGoal(req, res, next) {
  try {
    const goal = await Goal.findOne({ _id: req.params.id, user: req.user._id });
    if (!goal) return res.status(404).json({ success: false, message: 'Goal not found.' });

    // Passing the saved start date lets a goal that already started keep it
    const { errors, values } = validateGoal(req.body, toDateString(goal.startDate));
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });
    }

    Object.assign(goal, values);
    await goal.save();
    res.json({ success: true, message: 'Goal updated successfully.', goal: await withProgress(goal) });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/goals/:id
async function deleteGoal(req, res, next) {
  try {
    const goal = await Goal.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!goal) return res.status(404).json({ success: false, message: 'Goal not found.' });
    res.json({ success: true, message: 'Goal deleted.' });
  } catch (error) {
    next(error);
  }
}

module.exports = { getGoals, createGoal, updateGoal, deleteGoal, withProgress };
