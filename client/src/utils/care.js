// Shared helpers for doctors and appointments (Story 5)

export const MODES = {
  chat: { label: 'Chat', icon: 'bi-chat-dots', badge: 'bg-info text-dark' },
  video: { label: 'Video call', icon: 'bi-camera-video', badge: 'bg-primary' },
  'in-person': { label: 'In person', icon: 'bi-hospital', badge: 'bg-secondary' },
};

export const APPOINTMENT_STATUS = {
  booked: { label: 'Confirmed', badge: 'bg-success' },
  completed: { label: 'Completed', badge: 'bg-primary' },
  cancelled: { label: 'Cancelled', badge: 'bg-secondary' },
};

export const SHARE_TYPES = {
  profile: 'Personal information (age, height, weight, medical conditions)',
  vitals: 'Vital signs (last 100 readings)',
  workouts: 'Workouts (last 50)',
};

// "Mon, 22 Dec"
export function formatDay(value) {
  return new Date(value).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

// "09:30"
export function formatTime(value) {
  return new Date(value).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}

// Local "YYYY-MM-DD" key of a date, used to group slots and appointments by day
export function dayKey(value) {
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// The video call can be joined from 15 minutes before the start until 1 hour after the end
export function canJoinCall(appointment) {
  const now = Date.now();
  return appointment.mode === 'video' && appointment.status !== 'cancelled'
    && now >= new Date(appointment.startAt).getTime() - 15 * 60 * 1000
    && now <= new Date(appointment.endAt).getTime() + 60 * 60 * 1000;
}

export function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
