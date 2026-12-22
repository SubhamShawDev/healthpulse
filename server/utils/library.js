// Shared lists for the health library (Story 6)
const RESOURCE_TYPES = ['article', 'video', 'podcast'];
const LIBRARY_CATEGORIES = [
  'Nutrition',
  'Exercise',
  'Heart Health',
  'Diabetes',
  'Mental Health',
  'Sleep',
  'Weight Management',
  'Lifestyle',
];
const FORUM_CATEGORIES = ['General', ...LIBRARY_CATEGORIES];

module.exports = { RESOURCE_TYPES, LIBRARY_CATEGORIES, FORUM_CATEGORIES };
