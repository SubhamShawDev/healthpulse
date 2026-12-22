const Workout = require('../models/Workout');
const Goal = require('../models/Goal');
const Vital = require('../models/Vital');
const Recommendation = require('../models/Recommendation');
const Connection = require('../models/Connection');
const ForumPost = require('../models/ForumPost');
const { notify } = require('./notify');
const { toDateString } = require('./dateUtils');

// Badges a user can earn (Story 7 gamification). Each badge has a test that
// looks at the user's real data in MongoDB.
const BADGES = {
  first_workout: { name: 'First step', description: 'Log your first workout', icon: 'bi-flag', points: 20 },
  ten_workouts: { name: 'Keep moving', description: 'Log 10 workouts', icon: 'bi-trophy', points: 50 },
  active_week: { name: 'Active week', description: '150 active minutes in 7 days', icon: 'bi-lightning-charge', points: 50 },
  streak_3: { name: 'On a roll', description: 'Work out 3 days in a row', icon: 'bi-fire', points: 40 },
  goal_achiever: { name: 'Goal getter', description: 'Complete a fitness goal', icon: 'bi-bullseye', points: 60 },
  vitals_tracker: { name: 'Health tracker', description: 'Record 10 vital sign readings', icon: 'bi-heart-pulse', points: 40 },
  tip_taker: { name: 'Tip taker', description: 'Complete a health recommendation', icon: 'bi-lightbulb', points: 30 },
  bookworm: { name: 'Bookworm', description: 'Finish 5 items from your reading list', icon: 'bi-book', points: 30 },
  team_player: { name: 'Team player', description: 'Connect with a friend or family member', icon: 'bi-people', points: 20 },
  community_voice: { name: 'Community voice', description: 'Start a discussion in the forum', icon: 'bi-chat-square-text', points: 20 },
};

// Longest run of consecutive days with at least one workout
function longestStreak(dateStrings) {
  const days = [...new Set(dateStrings)].sort();
  let best = 0;
  let current = 0;
  let previous = null;
  days.forEach((day) => {
    const expected = previous ? toDateString(new Date(new Date(`${previous}T00:00:00Z`).getTime() + 86400000)) : null;
    current = day === expected ? current + 1 : 1;
    best = Math.max(best, current);
    previous = day;
  });
  return best;
}

// Works out which badges the user has earned, saves new ones, and updates the points.
// Points: 10 per workout, 2 per vital reading, 15 per completed recommendation, plus badge points.
async function updateAchievements(user, goalsWithProgress = []) {
  const weekAgo = new Date(Date.now() - 7 * 86400000);
  const [workoutCount, weekWorkouts, workoutDates, vitalCount, doneRecs, friendCount, postCount] = await Promise.all([
    Workout.countDocuments({ user: user._id }),
    Workout.find({ user: user._id, date: { $gte: weekAgo } }).select('durationMinutes'),
    Workout.find({ user: user._id }).select('date'),
    Vital.countDocuments({ user: user._id }),
    Recommendation.countDocuments({ user: user._id, status: 'completed' }),
    Connection.countDocuments({ status: 'accepted', $or: [{ requester: user._id }, { recipient: user._id }] }),
    ForumPost.countDocuments({ author: user._id }),
  ]);
  const weekMinutes = weekWorkouts.reduce((sum, w) => sum + w.durationMinutes, 0);
  const finishedReading = (user.readingList || []).filter((i) => i.completed).length;
  let goals = goalsWithProgress;
  if (!goals.length) {
    const { withProgress } = require('../controllers/goalController'); // eslint-disable-line global-require
    goals = await Promise.all((await Goal.find({ user: user._id })).map(withProgress));
  }

  const earnedNow = {
    first_workout: workoutCount >= 1,
    ten_workouts: workoutCount >= 10,
    active_week: weekMinutes >= 150,
    streak_3: longestStreak(workoutDates.map((w) => toDateString(w.date))) >= 3,
    goal_achiever: goals.some((g) => g.progress.status === 'completed'),
    vitals_tracker: vitalCount >= 10,
    tip_taker: doneRecs >= 1,
    bookworm: finishedReading >= 5,
    team_player: friendCount >= 1,
    community_voice: postCount >= 1,
  };

  // Badges are kept once earned (e.g. "Active week" stays even after a quiet week)
  const owned = new Set(user.badges.map((b) => b.key));
  const newBadges = Object.keys(earnedNow).filter((key) => earnedNow[key] && !owned.has(key));
  newBadges.forEach((key) => user.badges.push({ key }));

  const badgePoints = user.badges.reduce((sum, b) => sum + (BADGES[b.key]?.points || 0), 0);
  const points = workoutCount * 10 + vitalCount * 2 + doneRecs * 15 + badgePoints;

  if (newBadges.length > 0 || user.points !== points) {
    user.points = points;
    await user.save();
  }
  for (const key of newBadges) {
    // eslint-disable-next-line no-await-in-loop
    await notify(user._id, {
      type: 'badge',
      title: `Badge earned: ${BADGES[key].name}`,
      message: `${BADGES[key].description}. +${BADGES[key].points} points!`,
      link: '/dashboard',
    });
  }

  // Level: every 200 points is a new level
  const level = Math.floor(points / 200) + 1;
  return {
    points,
    level,
    nextLevelAt: level * 200,
    badges: Object.entries(BADGES).map(([key, badge]) => {
      const earned = user.badges.find((b) => b.key === key);
      return { key, ...badge, earned: Boolean(earned), earnedAt: earned ? earned.earnedAt : null };
    }),
    newBadges: newBadges.map((key) => BADGES[key].name),
  };
}

module.exports = { BADGES, updateAchievements, longestStreak };
