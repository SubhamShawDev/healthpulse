// Frontend copy of the fitness rules in server/utils/fitness.js.
// Used to show errors immediately and preview calories. The server always
// re-checks everything and calculates the calories that are actually saved.
import { todayString, addDays } from './format';

export const ACTIVITIES = {
  Running: { met: { Low: 7.0, Moderate: 9.8, High: 11.5 }, usesDistance: true, maxSpeed: 25, icon: 'bi-person-walking' },
  Walking: { met: { Low: 2.8, Moderate: 3.5, High: 5.0 }, usesDistance: true, maxSpeed: 10, icon: 'bi-person-walking' },
  Cycling: { met: { Low: 4.0, Moderate: 6.8, High: 10.0 }, usesDistance: true, maxSpeed: 80, icon: 'bi-bicycle' },
  Swimming: { met: { Low: 5.8, Moderate: 7.0, High: 9.8 }, usesDistance: true, maxSpeed: 8, icon: 'bi-water' },
  'Gym Workout': { met: { Low: 3.5, Moderate: 5.0, High: 6.0 }, usesDistance: false, icon: 'bi-trophy' },
  Yoga: { met: { Low: 2.5, Moderate: 3.0, High: 4.0 }, usesDistance: false, icon: 'bi-flower1' },
  HIIT: { met: { Low: 6.0, Moderate: 8.0, High: 10.0 }, usesDistance: false, icon: 'bi-lightning-charge' },
  Dancing: { met: { Low: 4.5, Moderate: 5.5, High: 7.3 }, usesDistance: false, icon: 'bi-music-note-beamed' },
  Other: { met: { Low: 3.0, Moderate: 4.5, High: 6.0 }, usesDistance: false, icon: 'bi-activity' },
};

export const ACTIVITY_TYPES = Object.keys(ACTIVITIES);
export const DISTANCE_ACTIVITIES = ACTIVITY_TYPES.filter((t) => ACTIVITIES[t].usesDistance);
export const INTENSITIES = ['Low', 'Moderate', 'High'];

export function estimateCalories(activityType, intensity, durationMinutes, weightKg) {
  const activity = ACTIVITIES[activityType];
  const minutes = Number(durationMinutes);
  if (!activity || !INTENSITIES.includes(intensity) || !Number.isFinite(minutes) || minutes <= 0 || !weightKg) return null;
  return Math.round(activity.met[intensity] * weightKg * (minutes / 60));
}

function isEmpty(value) {
  return value === undefined || value === null || String(value).trim() === '';
}

export function validateWorkout(data) {
  const errors = {};
  const today = todayString();

  if (isEmpty(data.activityType)) errors.activityType = 'Activity type is required.';
  else if (!ACTIVITY_TYPES.includes(data.activityType)) errors.activityType = 'Please select a valid activity type.';

  if (isEmpty(data.date)) errors.date = 'Date is required.';
  else if (data.date > today) errors.date = 'You cannot log a workout for a future date.';
  else if (data.date < addDays(today, -365)) errors.date = 'Workouts can only be logged for the last 365 days.';

  const duration = Number(data.durationMinutes);
  if (isEmpty(data.durationMinutes)) errors.durationMinutes = 'Duration is required.';
  else if (!Number.isInteger(duration)) errors.durationMinutes = 'Duration must be a whole number of minutes.';
  else if (duration < 1) errors.durationMinutes = 'Duration must be at least 1 minute.';
  else if (duration > 1440) errors.durationMinutes = 'A workout cannot be longer than 24 hours (1440 minutes).';

  if (isEmpty(data.intensity)) errors.intensity = 'Intensity is required.';

  const activity = ACTIVITIES[data.activityType];
  if (activity && activity.usesDistance) {
    const distance = Number(data.distanceKm);
    if (isEmpty(data.distanceKm)) errors.distanceKm = `Distance is required for ${data.activityType.toLowerCase()}.`;
    else if (!Number.isFinite(distance)) errors.distanceKm = 'Distance must be a number.';
    else if (distance <= 0) errors.distanceKm = 'Distance must be greater than 0.';
    else if (distance > 300) errors.distanceKm = 'Distance cannot be more than 300 km.';
    else if (!errors.durationMinutes) {
      const speed = distance / (duration / 60);
      if (speed > activity.maxSpeed) {
        errors.distanceKm = `${distance} km in ${duration} minutes is ${speed.toFixed(1)} km/h, which is not realistic for ${data.activityType.toLowerCase()} (maximum ${activity.maxSpeed} km/h).`;
      }
    }
  }

  if (data.notes && data.notes.trim().length > 200) errors.notes = 'Notes must be 200 characters or fewer.';
  return errors;
}

export function validateGoal(data, originalStartDate) {
  const errors = {};
  const today = todayString();

  if (isEmpty(data.activityType)) errors.activityType = 'Activity is required.';
  if (!['distance', 'duration'].includes(data.targetType)) errors.targetType = 'Please choose a distance or time target.';
  else if (
    data.targetType === 'distance' &&
    data.activityType &&
    data.activityType !== 'Any' &&
    !DISTANCE_ACTIVITIES.includes(data.activityType)
  ) {
    errors.targetType = `${data.activityType} does not record distance. Choose a time target instead.`;
  }

  const limits = data.targetType === 'distance' ? { min: 1, max: 5000, unit: 'km' } : { min: 10, max: 30000, unit: 'minutes' };
  const target = Number(data.targetValue);
  if (isEmpty(data.targetValue)) errors.targetValue = 'Target is required.';
  else if (!Number.isFinite(target)) errors.targetValue = 'Target must be a number.';
  else if (data.targetType === 'duration' && !Number.isInteger(target)) errors.targetValue = 'Time target must be a whole number of minutes.';
  else if (target < limits.min || target > limits.max) {
    errors.targetValue = `Target must be between ${limits.min} and ${limits.max} ${limits.unit}.`;
  }

  if (isEmpty(data.startDate)) errors.startDate = 'Start date is required.';
  else if (data.startDate < today && data.startDate !== originalStartDate) errors.startDate = 'The start date cannot be before today.';

  if (isEmpty(data.endDate)) errors.endDate = 'End date is required.';
  else if (data.startDate && data.endDate < data.startDate) errors.endDate = 'The end date must be on or after the start date.';
  else if (data.endDate < today) errors.endDate = 'The end date cannot be in the past.';
  else if (data.startDate) {
    const days = (new Date(data.endDate) - new Date(data.startDate)) / (24 * 60 * 60 * 1000);
    if (days > 365) errors.endDate = 'A goal can last at most 365 days.';
  }

  const title = (data.title || '').trim();
  if (title && (title.length < 3 || title.length > 60)) errors.title = 'Title must be between 3 and 60 characters.';
  return errors;
}
