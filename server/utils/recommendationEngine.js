const Workout = require('../models/Workout');
const Goal = require('../models/Goal');
const Vital = require('../models/Vital');

// ------------------------------------------------------------------
// Rule-based recommendation engine (Story 4).
// It reads the user's own data from MongoDB (profile, workouts, goals, vitals)
// and returns a list of recommendations. No external service is used.
//
// Safety rules:
//  - Recommendations are general wellbeing tips, never a diagnosis or treatment.
//  - Medical conditions from the profile change the advice so it never conflicts
//    with them (e.g. no high-intensity exercise for heart conditions,
//    low-impact exercise for joint problems, no sugary drinks for diabetes).
//  - When a reading is outside the healthy range, the advice is to talk to a doctor.
// ------------------------------------------------------------------

const DAY = 24 * 60 * 60 * 1000;

// Looks for keywords in the user's medical conditions
function detectConditions(conditions = []) {
  const text = conditions.join(' ').toLowerCase();
  const has = (...words) => words.some((w) => text.includes(w));
  return {
    heart: has('heart', 'cardiac', 'angina', 'arrhythmia', 'coronary'),
    hypertension: has('hypertension', 'high blood pressure', 'blood pressure'),
    diabetes: has('diabet', 'blood sugar', 'insulin'),
    joints: has('arthritis', 'joint', 'knee', 'back pain', 'osteo', 'hip'),
    asthma: has('asthma', 'copd', 'breath'),
    pregnancy: has('pregnan'),
    kidney: has('kidney', 'renal'),
    cholesterol: has('cholesterol'),
  };
}

// Collects everything the rules need in one object
async function collectData(user) {
  const now = Date.now();
  const weekAgo = new Date(now - 7 * DAY);
  const monthAgo = new Date(now - 30 * DAY);

  const [weekWorkouts, monthWorkoutCount, activeGoals] = await Promise.all([
    Workout.find({ user: user._id, date: { $gte: weekAgo } }).select('durationMinutes intensity activityType'),
    Workout.countDocuments({ user: user._id, date: { $gte: monthAgo } }),
    Goal.countDocuments({ user: user._id, endDate: { $gte: new Date(new Date().toISOString().slice(0, 10)) } }),
  ]);

  const latest = {};
  for (const type of ['bloodPressure', 'heartRate', 'weight', 'bloodSugar', 'cholesterol']) {
    // eslint-disable-next-line no-await-in-loop
    latest[type] = await Vital.findOne({ user: user._id, type }).sort({ recordedAt: -1 });
  }

  const weekMinutes = weekWorkouts.reduce((sum, w) => sum + w.durationMinutes, 0);
  const strengthSessions = weekWorkouts.filter((w) => w.activityType === 'Strength Training').length;
  const bmi = user.height && user.weight ? user.weight / (user.height / 100) ** 2 : null;

  return {
    user,
    age: user.age,
    bmi,
    conditions: detectConditions(user.medicalConditions),
    weekMinutes,
    weekWorkoutCount: weekWorkouts.length,
    strengthSessions,
    monthWorkoutCount,
    activeGoals,
    latest,
    bpCheckedRecently: latest.bloodPressure && latest.bloodPressure.recordedAt >= monthAgo,
  };
}

// Extra warning added to exercise advice when a condition needs care
function exerciseCaution(c) {
  if (c.heart || c.hypertension) return 'Because your profile lists a heart or blood pressure condition, keep to light or moderate effort and ask your doctor before increasing intensity.';
  if (c.pregnancy) return 'Because your profile mentions pregnancy, check with your doctor or midwife before starting new exercise.';
  if (c.asthma) return 'Keep your inhaler with you and warm up slowly.';
  return '';
}

// Activity ideas that suit the user's conditions
function suitableActivities(c) {
  if (c.joints) return 'low-impact activities such as swimming, cycling or brisk walking on flat ground';
  if (c.heart || c.hypertension || c.pregnancy) return 'gentle activities such as walking, light cycling or yoga';
  return 'brisk walking, cycling, swimming or dancing';
}

// Every rule returns a recommendation object or null if it does not apply
const RULES = [
  // ---------------- Exercise ----------------
  (d) => {
    if (d.weekMinutes >= 150) return null;
    const caution = exerciseCaution(d.conditions);
    return {
      ruleKey: 'exercise_weekly_minutes',
      category: 'Exercise',
      priority: d.weekMinutes < 60 ? 'high' : 'medium',
      title: 'Build up to 150 minutes of activity a week',
      description: `Adults are generally advised to do about 150 minutes of moderate activity each week. You logged ${d.weekMinutes} minutes in the last 7 days.`,
      reason: `Based on your workouts from the last 7 days (${d.weekWorkoutCount} workout(s), ${d.weekMinutes} minutes).`,
      steps: [
        `Plan ${Math.max(Math.ceil((150 - d.weekMinutes) / 30), 1)} more session(s) of about 30 minutes this week.`,
        `Choose ${suitableActivities(d.conditions)}.`,
        'Log each workout on the Fitness page to see your progress.',
        ...(caution ? [caution] : []),
      ],
      link: '/fitness',
      linkLabel: 'Log a workout',
    };
  },
  (d) => {
    if (d.monthWorkoutCount > 0) return null;
    return {
      ruleKey: 'exercise_get_started',
      category: 'Exercise',
      priority: 'high',
      title: 'Get started with short, easy walks',
      description: 'You have not logged any workouts in the last 30 days. Starting small makes it easier to build a habit.',
      reason: 'Based on your workout history (no workouts in the last 30 days).',
      steps: [
        'Take a 10-minute walk today, at a pace where you can still talk.',
        'Repeat it on at least 3 days this week.',
        'Add 5 minutes each week as it feels easier.',
        ...(exerciseCaution(d.conditions) ? [exerciseCaution(d.conditions)] : []),
      ],
      link: '/fitness',
      linkLabel: 'Log a workout',
    };
  },
  (d) => {
    // Strength advice only when the user is already active, and not for heart conditions or pregnancy
    if (d.weekMinutes < 150 || d.strengthSessions >= 2 || d.conditions.heart || d.conditions.pregnancy) return null;
    return {
      ruleKey: 'exercise_strength',
      category: 'Exercise',
      priority: 'low',
      title: 'Add two strength sessions a week',
      description: 'You are meeting the weekly activity target. Muscle-strengthening work on 2 days a week helps bones, joints and balance.',
      reason: `Based on your workouts from the last 7 days (${d.weekMinutes} minutes, ${d.strengthSessions} strength session(s)).`,
      steps: [
        'Pick two non-consecutive days.',
        d.conditions.joints ? 'Use resistance bands or light weights and avoid painful movements.' : 'Do squats, push-ups (against a wall if needed) and lunges - 2 sets of 10 each.',
        'Log the sessions as "Strength Training".',
      ],
      link: '/fitness',
      linkLabel: 'Log a workout',
    };
  },
  (d) => {
    if (!d.age || d.age < 65) return null;
    return {
      ruleKey: 'exercise_balance',
      category: 'Exercise',
      priority: 'medium',
      title: 'Practise balance exercises',
      description: 'Balance exercises help prevent falls as we get older.',
      reason: `Based on your age (${d.age}) in your profile.`,
      steps: [
        'Stand on one foot for 10 seconds while holding a chair, then switch.',
        'Walk heel-to-toe in a straight line for 10 steps.',
        'Repeat a few times on most days.',
      ],
      link: '/library?category=Exercise',
      linkLabel: 'Exercise resources',
    };
  },
  (d) => {
    if (d.activeGoals > 0) return null;
    return {
      ruleKey: 'exercise_set_goal',
      category: 'Exercise',
      priority: 'low',
      title: 'Set a fitness goal',
      description: 'People who set a specific goal are more likely to stay active.',
      reason: 'You have no active fitness goals.',
      steps: ['Open the Goals page.', 'Choose a realistic target, e.g. walk 20 km this month.', 'Check your progress each week.'],
      link: '/goals',
      linkLabel: 'Set a goal',
    };
  },

  // ---------------- Nutrition ----------------
  (d) => {
    if (!d.bmi || d.bmi < 25) return null;
    return {
      ruleKey: 'nutrition_healthy_weight',
      category: 'Nutrition',
      priority: d.bmi >= 30 ? 'high' : 'medium',
      title: 'Move towards a healthy weight with balanced meals',
      description: `Your BMI is ${d.bmi.toFixed(1)}. The healthy range is 18.5 to 24.9. Small, steady changes are the most sustainable.`,
      reason: `Based on your height (${d.user.height} cm) and weight (${d.user.weight} kg).`,
      steps: [
        'Fill half your plate with vegetables at lunch and dinner.',
        d.conditions.diabetes ? 'Choose whole grains and keep portions of rice, bread and potatoes small.' : 'Swap white bread and rice for whole-grain versions.',
        'Drink water instead of sugary drinks.',
        'Record your weight once a week on the Vitals page.',
      ],
      link: '/library?category=Nutrition',
      linkLabel: 'Nutrition resources',
    };
  },
  (d) => {
    if (!d.bmi || d.bmi >= 18.5) return null;
    return {
      ruleKey: 'nutrition_underweight',
      category: 'Nutrition',
      priority: 'medium',
      title: 'Add nutrient-rich foods to reach a healthy weight',
      description: `Your BMI is ${d.bmi.toFixed(1)}, which is below the healthy range of 18.5 to 24.9.`,
      reason: `Based on your height (${d.user.height} cm) and weight (${d.user.weight} kg).`,
      steps: [
        'Eat regular meals and add healthy snacks such as nuts, yoghurt or bananas.',
        'Include protein (eggs, beans, lentils, fish, paneer) with each meal.',
        'If you are losing weight without trying, talk to a doctor.',
      ],
      link: '/library?category=Nutrition',
      linkLabel: 'Nutrition resources',
    };
  },
  (d) => {
    const bp = d.latest.bloodPressure;
    if (!(bp && bp.status !== 'normal' && bp.status !== 'low') && !d.conditions.hypertension) return null;
    return {
      ruleKey: 'nutrition_less_salt',
      category: 'Nutrition',
      priority: bp && bp.status === 'high' ? 'high' : 'medium',
      title: 'Cut down on salt',
      description: 'Eating less salt is one of the simplest ways to support healthy blood pressure.',
      reason: bp && bp.status !== 'normal'
        ? `Based on your latest blood pressure reading (${bp.systolic}/${bp.diastolic} mmHg).`
        : 'Based on the blood pressure condition listed in your profile.',
      steps: [
        'Do not add salt at the table; use herbs, lemon or spices instead.',
        'Limit pickles, papad, chips, instant noodles and processed meats.',
        'Check food labels and choose low-sodium options.',
      ],
      link: '/library?category=Nutrition',
      linkLabel: 'Nutrition resources',
    };
  },
  (d) => {
    const sugar = d.latest.bloodSugar;
    if (!(sugar && sugar.status !== 'normal' && sugar.status !== 'low') && !d.conditions.diabetes) return null;
    return {
      ruleKey: 'nutrition_less_sugar',
      category: 'Nutrition',
      priority: sugar && sugar.status === 'high' ? 'high' : 'medium',
      title: 'Limit added sugar and choose high-fibre foods',
      description: 'Less added sugar and more fibre help keep blood sugar steady.',
      reason: sugar && sugar.status !== 'normal'
        ? `Based on your latest blood sugar reading (${sugar.value} mg/dL).`
        : 'Based on the diabetes-related condition listed in your profile.',
      steps: [
        'Replace sweets, soft drinks and fruit juices with water or unsweetened drinks.',
        'Choose whole fruit instead of juice.',
        'Add fibre: vegetables, dals, oats and whole grains.',
        ...(d.conditions.diabetes ? ['Follow the eating plan agreed with your doctor or dietitian.'] : []),
      ],
      link: '/library?category=Nutrition',
      linkLabel: 'Nutrition resources',
    };
  },
  (d) => {
    const chol = d.latest.cholesterol;
    if (!(chol && chol.status !== 'normal') && !d.conditions.cholesterol) return null;
    return {
      ruleKey: 'nutrition_cholesterol',
      category: 'Nutrition',
      priority: chol && chol.status === 'high' ? 'high' : 'medium',
      title: 'Swap saturated fats for healthier fats',
      description: 'Reducing saturated fat can help lower cholesterol.',
      reason: chol && chol.status !== 'normal'
        ? `Based on your latest cholesterol reading (${chol.value} mg/dL).`
        : 'Based on the cholesterol condition listed in your profile.',
      steps: [
        'Cook with small amounts of vegetable oils instead of ghee or butter.',
        'Eat fewer fried foods and fatty meats.',
        'Add oats, beans, nuts and fruit to your meals.',
      ],
      link: '/library?category=Nutrition',
      linkLabel: 'Nutrition resources',
    };
  },
  () => ({
    ruleKey: 'nutrition_hydration',
    category: 'Nutrition',
    priority: 'low',
    title: 'Drink enough water through the day',
    description: 'Staying hydrated supports energy, concentration and exercise.',
    reason: 'A general tip for everyone.',
    steps: ['Keep a water bottle with you.', 'Drink a glass of water with each meal.', 'Drink more on hot days and when you exercise.'],
    link: '/library?category=Nutrition',
    linkLabel: 'Nutrition resources',
  }),

  // ---------------- Vitals ----------------
  (d) => {
    const abnormal = ['bloodPressure', 'heartRate', 'bloodSugar', 'cholesterol']
      .map((t) => d.latest[t])
      .filter((v) => v && v.status !== 'normal');
    if (abnormal.length === 0) return null;
    return {
      ruleKey: 'vitals_talk_to_doctor',
      category: 'Vitals',
      priority: 'high',
      title: 'Discuss your recent readings with a doctor',
      description: 'Some of your latest readings are outside the typical healthy range. A doctor can tell you what they mean for you.',
      reason: `Based on your latest readings: ${abnormal.map((v) => (v.type === 'bloodPressure' ? `blood pressure ${v.systolic}/${v.diastolic}` : `${v.type === 'heartRate' ? 'heart rate' : v.type === 'bloodSugar' ? 'blood sugar' : 'cholesterol'} ${v.value}`)).join(', ')}.`,
      steps: [
        'Take the measurement again at a calm moment to confirm it.',
        'Book a consultation with a doctor in Healthpulse.',
        'Share your vitals with the doctor so they can review them before the appointment.',
      ],
      link: '/doctors',
      linkLabel: 'Find a doctor',
    };
  },
  (d) => {
    if (d.bpCheckedRecently) return null;
    return {
      ruleKey: 'vitals_check_bp',
      category: 'Vitals',
      priority: d.conditions.hypertension || d.conditions.heart || (d.age && d.age >= 40) ? 'medium' : 'low',
      title: 'Check your blood pressure',
      description: 'You have no blood pressure reading from the last 30 days. Regular checks help spot changes early.',
      reason: 'Based on your vital sign history.',
      steps: [
        'Sit quietly for 5 minutes before measuring.',
        'Record the reading on the Vitals page.',
        'Set a reminder so you remember to measure regularly.',
      ],
      link: '/vitals?add=bloodPressure',
      linkLabel: 'Record blood pressure',
    };
  },

  // ---------------- Lifestyle ----------------
  (d) => {
    const hr = d.latest.heartRate;
    if (!hr || hr.status !== 'high') return null;
    return {
      ruleKey: 'lifestyle_relax',
      category: 'Lifestyle',
      priority: 'medium',
      title: 'Make time to relax and sleep well',
      description: 'Stress, caffeine and poor sleep can raise your resting heart rate.',
      reason: `Based on your latest resting heart rate (${hr.value} bpm).`,
      steps: [
        'Try 5 minutes of slow breathing: in for 4 seconds, out for 6.',
        'Limit tea, coffee and energy drinks, especially after lunch.',
        'Aim for 7 to 9 hours of sleep with a regular bedtime.',
      ],
      link: '/library?category=Lifestyle',
      linkLabel: 'Lifestyle resources',
    };
  },
  () => ({
    ruleKey: 'lifestyle_sleep',
    category: 'Lifestyle',
    priority: 'low',
    title: 'Keep a regular sleep routine',
    description: 'Most adults need 7 to 9 hours of sleep for good health.',
    reason: 'A general tip for everyone.',
    steps: ['Go to bed and wake up at the same time each day.', 'Avoid screens for 30 minutes before bed.', 'Keep your bedroom cool, dark and quiet.'],
    link: '/library?category=Lifestyle',
    linkLabel: 'Lifestyle resources',
  }),
];

// Runs all rules and returns the recommendations that apply to this user
async function buildRecommendations(user) {
  const data = await collectData(user);
  return RULES.map((rule) => rule(data)).filter(Boolean);
}

module.exports = { buildRecommendations, detectConditions };
