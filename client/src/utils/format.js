// Small helpers for showing dates and numbers in a friendly way.

function pad(number) {
  return String(number).padStart(2, '0');
}

// Today's date as "YYYY-MM-DD" (the format used by <input type="date">)
export function todayString() {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// addDays("2026-12-22", -7) -> "2026-12-15"
export function addDays(dateString, days) {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// A date saved by the server ("2026-12-22T00:00:00.000Z") -> "2026-12-22"
export function toInputDate(value) {
  if (!value) return '';
  return new Date(value).toISOString().slice(0, 10);
}

// Dates are stored as midnight UTC, so we display them in UTC to avoid showing the day before
export function formatDate(value) {
  if (!value) return '-';
  const date = typeof value === 'string' && value.length === 10 ? new Date(`${value}T00:00:00.000Z`) : new Date(value);
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function formatShortDate(value) {
  const date = new Date(`${value}T00:00:00.000Z`);
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

// Date and time in the user's own time zone, e.g. for messages
export function formatDateTime(value) {
  if (!value) return '-';
  return new Date(value).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

// 95 -> "1 h 35 min"
export function formatDuration(minutes) {
  if (!minutes) return '0 min';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  if (rest === 0) return `${hours} h`;
  return `${hours} h ${rest} min`;
}

export function formatNumber(value, decimals = 0) {
  return Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}
