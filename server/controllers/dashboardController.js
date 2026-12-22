const Workout = require('../models/Workout');
const Goal = require('../models/Goal');
const Vital = require('../models/Vital');
const Recommendation = require('../models/Recommendation');
const Appointment = require('../models/Appointment');
const Connection = require('../models/Connection');
const Resource = require('../models/Resource');
const User = require('../models/User');
const { withProgress } = require('./goalController');
const { refreshRecommendations } = require('./recommendationController');
const { updateAchievements } = require('../utils/gamification');
const { todayString, addDays, toDate, toDateString } = require('../utils/dateUtils');
const { VITAL_TYPES } = require('../utils/vitals');

// All widgets, in the default order. The user can hide them and change the order.
const WIDGETS = ['alerts', 'profile', 'fitness', 'vitals', 'goals', 'recommendations', 'appointments', 'badges', 'feed'];

function widgetsOf(user) {
  return user.dashboardWidgets && user.dashboardWidgets.length ? user.dashboardWidgets : WIDGETS;
}

// GET /api/dashboard - everything for the single-page dashboard
async function getDashboard(req, res, next) {
  try {
    const user = req.user;
    const today = todayString();
    const from14 = addDays(today, -13);

    // ---------- Fitness: last 14 days ----------
    const workouts = await Workout.find({ user: user._id, date: { $gte: toDate(from14) } }).select('date durationMinutes caloriesBurned distanceKm activityType');
    const dailyMap = {};
    for (let i = 0; i < 14; i += 1) {
      const day = addDays(from14, i);
      dailyMap[day] = { date: day, minutes: 0, calories: 0 };
    }
    workouts.forEach((w) => {
      const day = dailyMap[toDateString(w.date)];
      if (day) {
        day.minutes += w.durationMinutes;
        day.calories += w.caloriesBurned;
      }
    });
    const daily = Object.values(dailyMap);
    const last7 = daily.slice(7);
    const prev7 = daily.slice(0, 7);
    const sum = (list, field) => list.reduce((s, d) => s + d[field], 0);
    const fitness = {
      daily,
      week: { minutes: sum(last7, 'minutes'), calories: Math.round(sum(last7, 'calories')), workouts: workouts.filter((w) => toDateString(w.date) >= addDays(today, -6)).length },
      previousWeek: { minutes: sum(prev7, 'minutes'), calories: Math.round(sum(prev7, 'calories')) },
      weeklyTargetMinutes: 150,
    };

    // ---------- Goals ----------
    const goalDocs = await Goal.find({ user: user._id }).sort({ endDate: 1 });
    const goals = await Promise.all(goalDocs.map(withProgress));
    const activeGoals = goals.filter((g) => g.progress.status === 'active').slice(0, 4);

    // ---------- Vitals: latest of each type + 30-day series for blood pressure and weight ----------
    const latestVitals = {};
    for (const type of Object.keys(VITAL_TYPES)) {
      // eslint-disable-next-line no-await-in-loop
      latestVitals[type] = await Vital.findOne({ user: user._id, type }).sort({ recordedAt: -1 });
    }
    const since30 = new Date(Date.now() - 30 * 86400000);
    const [bpSeries, weightSeries] = await Promise.all([
      Vital.find({ user: user._id, type: 'bloodPressure', recordedAt: { $gte: since30 } }).sort({ recordedAt: 1 }).select('systolic diastolic recordedAt status'),
      Vital.find({ user: user._id, type: 'weight', recordedAt: { $gte: since30 } }).sort({ recordedAt: 1 }).select('value recordedAt status'),
    ]);

    // ---------- Alerts: latest readings outside the healthy range ----------
    const alerts = Object.values(latestVitals)
      .filter((v) => v && v.status !== 'normal')
      .map((v) => ({ _id: v._id, type: v.type, status: v.status, message: v.alertMessage, recordedAt: v.recordedAt }));

    // ---------- Recommendations (only with consent) ----------
    let recommendations = null;
    if (user.adviceConsent) {
      await refreshRecommendations(user);
      const order = { high: 0, medium: 1, low: 2 };
      recommendations = (await Recommendation.find({ user: user._id, status: 'active' }))
        .sort((a, b) => order[a.priority] - order[b.priority])
        .slice(0, 3);
    }

    // ---------- Upcoming appointments ----------
    const appointments = await Appointment.find({ user: user._id, status: 'booked', endAt: { $gte: new Date() } })
      .sort({ startAt: 1 })
      .limit(3)
      .populate('doctor', 'name doctorProfile.specialization');

    // ---------- Feed: new library content + friends' recent activity ----------
    const connections = await Connection.find({ status: 'accepted', $or: [{ requester: user._id }, { recipient: user._id }] });
    const friendIds = connections.map((c) => (String(c.requester) === String(user._id) ? c.recipient : c.requester));
    const sharingFriends = await User.find({ _id: { $in: friendIds }, shareWorkouts: true, isActive: true }).select('_id');
    const [friendWorkouts, newResources] = await Promise.all([
      Workout.find({ user: { $in: sharingFriends.map((f) => f._id) } }).sort({ date: -1, createdAt: -1 }).limit(5)
        .populate('user', 'name').select('user activityType durationMinutes distanceKm date'),
      Resource.find().sort({ createdAt: -1 }).limit(4).select('title type category summary createdAt'),
    ]);

    // ---------- Gamification ----------
    const achievements = await updateAchievements(user, goals);

    const height = user.height ? user.height / 100 : null;
    res.json({
      success: true,
      widgets: widgetsOf(user),
      allWidgets: WIDGETS,
      profile: {
        name: user.name,
        age: user.age,
        gender: user.gender,
        height: user.height,
        weight: user.weight,
        bmi: height && user.weight ? Math.round((user.weight / (height * height)) * 10) / 10 : null,
        medicalConditions: user.medicalConditions,
      },
      fitness,
      goals: activeGoals,
      vitals: { latest: latestVitals, bloodPressure: bpSeries, weight: weightSeries },
      alerts,
      recommendations,
      adviceConsent: user.adviceConsent,
      appointments,
      feed: { friendWorkouts, newResources },
      achievements,
    });
  } catch (error) {
    next(error);
  }
}

// PUT /api/dashboard/widgets   body: { widgets: ['fitness', 'vitals', ...] } - visible widgets in order
async function updateWidgets(req, res, next) {
  try {
    const widgets = req.body.widgets;
    if (!Array.isArray(widgets) || widgets.some((w) => !WIDGETS.includes(w)) || new Set(widgets).size !== widgets.length) {
      return res.status(400).json({ success: false, message: 'Please choose widgets from the list.' });
    }
    if (widgets.length === 0) {
      return res.status(400).json({ success: false, message: 'Please keep at least one widget on your dashboard.' });
    }
    req.user.dashboardWidgets = widgets;
    await req.user.save();
    res.json({ success: true, message: 'Your dashboard layout was saved.', widgets });
  } catch (error) {
    next(error);
  }
}

module.exports = { getDashboard, updateWidgets, WIDGETS };
