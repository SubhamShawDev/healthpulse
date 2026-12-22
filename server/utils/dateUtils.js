// Date helpers. Dates travel between the browser and the server as simple
// "YYYY-MM-DD" strings and are stored in MongoDB as midnight UTC, so a workout
// logged on 22 Dec always stays on 22 Dec, whatever the time zone.

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function pad(number) {
  return String(number).padStart(2, '0');
}

// true for a real calendar date like "2026-02-28", false for "2026-02-31" or "hello"
function isValidDateString(text) {
  if (typeof text !== 'string' || !DATE_REGEX.test(text)) return false;
  const date = new Date(`${text}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

// "2026-12-22"  ->  Date object at midnight UTC
function toDate(text) {
  return new Date(`${text}T00:00:00.000Z`);
}

// Date object  ->  "2026-12-22"
function toDateString(date) {
  return new Date(date).toISOString().slice(0, 10);
}

// Today's date on this computer, as "YYYY-MM-DD"
function todayString() {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// addDays("2026-12-22", -7)  ->  "2026-12-15"
function addDays(text, days) {
  const date = toDate(text);
  date.setUTCDate(date.getUTCDate() + days);
  return toDateString(date);
}

// Number of days from one date string to another (end - start)
function daysBetween(start, end) {
  return Math.round((toDate(end) - toDate(start)) / (24 * 60 * 60 * 1000));
}

module.exports = { isValidDateString, toDate, toDateString, todayString, addDays, daysBetween };
