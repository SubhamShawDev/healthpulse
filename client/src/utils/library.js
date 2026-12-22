// Shared lists for the health library and forum (Story 6) - same as the server
export const LIBRARY_CATEGORIES = [
  'Nutrition',
  'Exercise',
  'Heart Health',
  'Diabetes',
  'Mental Health',
  'Sleep',
  'Weight Management',
  'Lifestyle',
];
export const FORUM_CATEGORIES = ['General', ...LIBRARY_CATEGORIES];

export const RESOURCE_TYPES = {
  article: { label: 'Article', icon: 'bi-file-text' },
  video: { label: 'Video', icon: 'bi-play-btn' },
  podcast: { label: 'Podcast', icon: 'bi-mic' },
};

export function mediaUrl(resource) {
  return resource.media?.storedName ? `/api/media/library/${resource.media.storedName}` : '';
}
