const { isValidDateString, toDate, todayString, addDays, daysBetween } = require('./dateUtils');

// Every activity a user can log.
// met       = "Metabolic Equivalent of Task" for Low / Moderate / High intensity,
//             approximate values from the Compendium of Physical Activities.
// usesDistance = whether a distance must be entered for this activity
// maxSpeed  = fastest realistic speed in km/h, used to reject impossible data
const ACTIVITIES = {
  Running: { met: { Low: 7.0, Moderate: 9.8, High: 11.5 }, usesDistance: true, maxSpeed: 25 },
  Walking: { met: { Low: 2.8, Moderate: 3.5, High: 5.0 }, usesDistance: true, maxSpeed: 10 },
  Cycling: { met: { Low: 4.0, Moderate: 6.8, High: 10.0 }, usesDistance: true, maxSpeed: 80 },
  Swimming: { met: { Low: 5.8, Moderate: 7.0, High: 9.8 }, usesDistance: true, maxSpeed: 8 },
  'Gym Workout': { met: { Low: 3.5, Moderate: 5.0, High: 6.0 }, usesDistance: false },
  Yoga: { met: { Low: 2.5, Moderate: 3.0, High: 4.0 }, usesDistance: false },
  HIIT: { met: { Low: 6.0, Moderate: 8.0, High: 10.0 }, usesDistance: false },
  Dancing: { met: { Low: 4.5, Moderate: 5.5, High: 7.3 }, usesDistance: false },
  Other: { met: { Low: 3.0, Moderate: 4.5, High: 6.0 }, usesDistance: false },
};

const ACTIVITY_TYPES = Object.keys(ACTIVITIES);
const DISTANCE_ACTIVITIES = ACTIVITY_TYPES.filter((type) => ACTIVITIES[type].usesDistance);
const INTENSITIES = ['Low', 'Moderate', 'High'];

const WORKOUT_LIMITS = {
  maxDurationMinutes: 1440, // 24 hours
  maxDistanceKm: 300,
  maxDaysInPast: 365,
  maxNotesLength: 200,
};

// Calories burned = MET x body weight (kg) x duration (hours)
function calculateCalories(activityType, intensity, durationMinutes, weightKg) {
  const met = ACTIVITIES[activityType].met[intensity];
  return Math.round(met * weightKg * (durationMinutes / 60));
}

function isEmpty(value) {
  return value === undefined || value === null || String(value).trim() === '';
}

// Checks a workout and returns { errors, values }.
// "values" holds the cleaned data, ready to save, when there are no errors.
function validateWorkout(data) {
  const errors = {};
  const values = {};

  // Activity type
  if (isEmpty(data.activityType)) errors.activityType = 'Activity type is required.';
  else if (!ACTIVITY_TYPES.includes(data.activityType)) errors.activityType = 'Please select a valid activity type.';
  else values.activityType = data.activityType;

  // Date: a real date, not in the future, and not more than a year ago
  const today = todayString();
  if (isEmpty(data.date)) errors.date = 'Date is required.';
  else if (!isValidDateString(data.date)) errors.date = 'Please enter a valid date.';
  else if (data.date > today) errors.date = 'You cannot log a workout for a future date.';
  else if (data.date < addDays(today, -WORKOUT_LIMITS.maxDaysInPast)) {
    errors.date = 'Workouts can only be logged for the last 365 days.';
  } else {
    values.dateString = data.date;
    values.date = toDate(data.date);
  }

  // Duration in whole minutes, 1 to 1440 (24 hours)
  const duration = Number(data.durationMinutes);
  if (isEmpty(data.durationMinutes)) errors.durationMinutes = 'Duration is required.';
  else if (!Number.isInteger(duration)) errors.durationMinutes = 'Duration must be a whole number of minutes.';
  else if (duration < 1) errors.durationMinutes = 'Duration must be at least 1 minute.';
  else if (duration > WORKOUT_LIMITS.maxDurationMinutes) {
    errors.durationMinutes = 'A workout cannot be longer than 24 hours (1440 minutes).';
  } else values.durationMinutes = duration;

  // Intensity
  if (isEmpty(data.intensity)) errors.intensity = 'Intensity is required.';
  else if (!INTENSITIES.includes(data.intensity)) errors.intensity = 'Please select Low, Moderate or High intensity.';
  else values.intensity = data.intensity;

  // Distance: required for running, walking, cycling and swimming; not used for the others
  const activity = ACTIVITIES[data.activityType];
  if (activity && activity.usesDistance) {
    const distance = Number(data.distanceKm);
    if (isEmpty(data.distanceKm)) errors.distanceKm = `Distance is required for ${data.activityType.toLowerCase()}.`;
    else if (!Number.isFinite(distance)) errors.distanceKm = 'Distance must be a number.';
    else if (distance <= 0) errors.distanceKm = 'Distance must be greater than 0.';
    else if (distance > WORKOUT_LIMITS.maxDistanceKm) {
      errors.distanceKm = `Distance cannot be more than ${WORKOUT_LIMITS.maxDistanceKm} km.`;
    } else {
      values.distanceKm = Math.round(distance * 100) / 100; // keep 2 decimal places

      // Reject impossible speeds, e.g. running 50 km in 30 minutes
      if (values.durationMinutes) {
        const speed = values.distanceKm / (values.durationMinutes / 60);
        if (speed > activity.maxSpeed) {
          errors.distanceKm =
            `${values.distanceKm} km in ${values.durationMinutes} minutes is ${speed.toFixed(1)} km/h, ` +
            `which is not realistic for ${data.activityType.toLowerCase()} (maximum ${activity.maxSpeed} km/h).`;
        }
      }
    }
  } else if (activity) {
    values.distanceKm = null;
  }

  // Optional notes
  const notes = isEmpty(data.notes) ? '' : String(data.notes).trim();
  if (notes.length > WORKOUT_LIMITS.maxNotesLength) {
    errors.notes = `Notes must be ${WORKOUT_LIMITS.maxNotesLength} characters or fewer.`;
  } else values.notes = notes;

  return { errors, values };
}

// ---------- Goals ----------

const GOAL_LIMITS = {
  distance: { min: 1, max: 5000 }, // km
  duration: { min: 10, max: 30000 }, // minutes
  maxDays: 365,
};

// Checks a goal. existingStartDate is given when editing, so an already-started
// goal can keep its original start date.
function validateGoal(data, existingStartDate) {
  const errors = {};
  const values = {};

  const goalActivities = ['Any', ...ACTIVITY_TYPES];
  if (isEmpty(data.activityType)) errors.activityType = 'Activity is required.';
  else if (!goalActivities.includes(data.activityType)) errors.activityType = 'Please select a valid activity.';
  else values.activityType = data.activityType;

  if (!['distance', 'duration'].includes(data.targetType)) {
    errors.targetType = 'Please choose a distance or time target.';
  } else {
    values.targetType = data.targetType;
    // A distance goal only makes sense for activities that have a distance
    if (
      data.targetType === 'distance' &&
      values.activityType &&
      values.activityType !== 'Any' &&
      !DISTANCE_ACTIVITIES.includes(values.activityType)
    ) {
      errors.targetType = `${values.activityType} does not record distance. Choose a time target instead.`;
    }
  }

  const limits = GOAL_LIMITS[data.targetType];
  if (limits) {
    const unit = data.targetType === 'distance' ? 'km' : 'minutes';
    const target = Number(data.targetValue);
    if (isEmpty(data.targetValue)) errors.targetValue = 'Target is required.';
    else if (!Number.isFinite(target)) errors.targetValue = 'Target must be a number.';
    else if (data.targetType === 'duration' && !Number.isInteger(target)) {
      errors.targetValue = 'Time target must be a whole number of minutes.';
    } else if (target < limits.min || target > limits.max) {
      errors.targetValue = `Target must be between ${limits.min} and ${limits.max} ${unit}.`;
    } else values.targetValue = Math.round(target * 100) / 100;
  }

  const today = todayString();
  if (isEmpty(data.startDate)) errors.startDate = 'Start date is required.';
  else if (!isValidDateString(data.startDate)) errors.startDate = 'Please enter a valid start date.';
  else if (data.startDate < today && data.startDate !== existingStartDate) {
    errors.startDate = 'The start date cannot be before today.';
  } else values.startDate = toDate(data.startDate);

  if (isEmpty(data.endDate)) errors.endDate = 'End date is required.';
  else if (!isValidDateString(data.endDate)) errors.endDate = 'Please enter a valid end date.';
  else if (values.startDate && data.endDate < data.startDate) errors.endDate = 'The end date must be on or after the start date.';
  else if (values.startDate && daysBetween(data.startDate, data.endDate) > GOAL_LIMITS.maxDays) {
    errors.endDate = 'A goal can last at most 365 days.';
  } else if (data.endDate < today) errors.endDate = 'The end date cannot be in the past.';
  else values.endDate = toDate(data.endDate);

  const title = isEmpty(data.title) ? '' : String(data.title).trim();
  if (title && (title.length < 3 || title.length > 60)) errors.title = 'Title must be between 3 and 60 characters.';
  else values.title = title;

  return { errors, values };
}

module.exports = {
  ACTIVITIES,
  ACTIVITY_TYPES,
  DISTANCE_ACTIVITIES,
  INTENSITIES,
  WORKOUT_LIMITS,
  GOAL_LIMITS,
  calculateCalories,
  validateWorkout,
  validateGoal,
};
