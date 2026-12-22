// Frontend helpers for vital signs (Story 3). The server re-checks every value
// and decides the healthy / unhealthy status.

export const VITAL_TYPES = {
  bloodPressure: { label: 'Blood pressure', unit: 'mmHg', icon: 'bi-heart-pulse' },
  heartRate: { label: 'Heart rate', unit: 'bpm', icon: 'bi-activity' },
  weight: { label: 'Weight', unit: 'kg', icon: 'bi-speedometer2' },
  bloodSugar: { label: 'Blood sugar', unit: 'mg/dL', icon: 'bi-droplet' },
  cholesterol: { label: 'Total cholesterol', unit: 'mg/dL', icon: 'bi-clipboard2-pulse' },
};

export const SUGAR_CONTEXTS = { fasting: 'Fasting', afterMeal: 'After a meal', random: 'Random' };

export const STATUS_STYLES = {
  normal: { label: 'Normal', badge: 'bg-success' },
  low: { label: 'Low', badge: 'bg-info text-dark' },
  elevated: { label: 'Elevated', badge: 'bg-warning text-dark' },
  high: { label: 'High', badge: 'bg-danger' },
};

export const REMINDER_INTERVALS = [
  { hours: 4, label: 'Every 4 hours' },
  { hours: 6, label: 'Every 6 hours' },
  { hours: 8, label: 'Every 8 hours' },
  { hours: 12, label: 'Twice a day (every 12 hours)' },
  { hours: 24, label: 'Daily' },
  { hours: 48, label: 'Every 2 days' },
  { hours: 168, label: 'Weekly' },
];

const REALISTIC = {
  systolic: { min: 50, max: 260 },
  diastolic: { min: 30, max: 160 },
  heartRate: { min: 25, max: 250 },
  weight: { min: 2, max: 400 },
  bloodSugar: { min: 20, max: 600 },
  cholesterol: { min: 50, max: 500 },
};

export function formatReading(vital) {
  if (vital.type === 'bloodPressure') return `${vital.systolic}/${vital.diastolic} mmHg`;
  return `${vital.value} ${VITAL_TYPES[vital.type].unit}`;
}

function pad(n) {
  return String(n).padStart(2, '0');
}

// ISO date -> "2026-12-22T08:30" for <input type="datetime-local"> (in the user's time zone)
export function toLocalInput(value) {
  const d = value ? new Date(value) : new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// "2026-12-22T08:30" (local time) -> ISO string for the server
export function fromLocalInput(value) {
  return new Date(value).toISOString();
}

function isEmpty(value) {
  return value === undefined || value === null || String(value).trim() === '';
}

function checkNumber(value, label, range, whole) {
  if (isEmpty(value)) return `${label} is required.`;
  const n = Number(value);
  if (!Number.isFinite(n)) return `${label} must be a number.`;
  if (whole && !Number.isInteger(n)) return `${label} must be a whole number.`;
  if (n < range.min || n > range.max) return `${label} must be between ${range.min} and ${range.max}. Please check the reading.`;
  return null;
}

export function validateVital(form) {
  const errors = {};
  if (!VITAL_TYPES[form.type]) errors.type = 'Please choose what you measured.';

  if (form.type === 'bloodPressure') {
    const s = checkNumber(form.systolic, 'Systolic (top number)', REALISTIC.systolic, true);
    const d = checkNumber(form.diastolic, 'Diastolic (bottom number)', REALISTIC.diastolic, true);
    if (s) errors.systolic = s;
    if (d) errors.diastolic = d;
    if (!s && !d && Number(form.diastolic) >= Number(form.systolic)) {
      errors.diastolic = 'The bottom number (diastolic) must be lower than the top number (systolic).';
    }
  } else if (form.type) {
    const labels = { heartRate: 'Heart rate', weight: 'Weight', bloodSugar: 'Blood sugar', cholesterol: 'Cholesterol' };
    const v = checkNumber(form.value, labels[form.type], REALISTIC[form.type], form.type === 'heartRate');
    if (v) errors.value = v;
  }
  if (form.type === 'bloodSugar' && !SUGAR_CONTEXTS[form.context]) errors.context = 'Please say when the blood sugar was measured.';

  if (isEmpty(form.recordedAt)) errors.recordedAt = 'Date and time are required.';
  else {
    const time = new Date(form.recordedAt).getTime();
    if (Number.isNaN(time)) errors.recordedAt = 'Please enter a valid date and time.';
    else if (time > Date.now() + 5 * 60 * 1000) errors.recordedAt = 'The reading cannot be in the future.';
    else if (time < Date.now() - 365 * 24 * 60 * 60 * 1000) errors.recordedAt = 'Readings can only be added for the last 365 days.';
  }
  if (form.notes && form.notes.length > 200) errors.notes = 'Notes must be 200 characters or fewer.';
  return errors;
}

// ---------- Import from a device or app export ----------
// CSV columns: type, systolic, diastolic, value, context, recordedAt
// JSON: an array of objects with the same keys
const TYPE_ALIASES = {
  bloodpressure: 'bloodPressure', bp: 'bloodPressure', 'blood pressure': 'bloodPressure',
  heartrate: 'heartRate', 'heart rate': 'heartRate', pulse: 'heartRate', hr: 'heartRate',
  weight: 'weight',
  bloodsugar: 'bloodSugar', 'blood sugar': 'bloodSugar', glucose: 'bloodSugar', 'blood glucose': 'bloodSugar',
  cholesterol: 'cholesterol', 'total cholesterol': 'cholesterol',
};
const CONTEXT_ALIASES = { fasting: 'fasting', aftermeal: 'afterMeal', 'after meal': 'afterMeal', 'after a meal': 'afterMeal', random: 'random' };

function splitCsvLine(line) {
  const cells = [];
  let current = '';
  let inQuotes = false;
  for (const char of line) {
    if (char === '"') inQuotes = !inQuotes;
    else if (char === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else current += char;
  }
  cells.push(current.trim());
  return cells;
}

function normaliseRecord(raw) {
  const record = {};
  Object.entries(raw).forEach(([key, val]) => {
    record[key.toLowerCase().replace(/[\s_-]/g, '')] = val;
  });
  const typeText = String(record.type || '').trim().toLowerCase();
  const time = record.recordedat || record.datetime || record.date || '';
  const parsedTime = time ? new Date(time) : null;
  return {
    type: TYPE_ALIASES[typeText] || TYPE_ALIASES[typeText.replace(/\s/g, '')] || typeText,
    systolic: record.systolic ?? '',
    diastolic: record.diastolic ?? '',
    value: record.value ?? '',
    context: CONTEXT_ALIASES[String(record.context || '').trim().toLowerCase()] || record.context || undefined,
    recordedAt: parsedTime && !Number.isNaN(parsedTime.getTime()) ? parsedTime.toISOString() : time,
  };
}

export function parseVitalsFile(text, fileName) {
  let rows;
  if (/\.json$/i.test(fileName)) {
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error('The JSON file could not be read. Please check that it is valid JSON.');
    }
    rows = Array.isArray(data) ? data : data.readings;
    if (!Array.isArray(rows)) throw new Error('The JSON file must contain a list of readings.');
  } else if (/\.csv$/i.test(fileName)) {
    const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
    if (lines.length < 2) throw new Error('The CSV file needs a header row and at least one reading.');
    const headers = splitCsvLine(lines[0]);
    rows = lines.slice(1).map((line) => {
      const cells = splitCsvLine(line);
      const obj = {};
      headers.forEach((h, i) => {
        obj[h] = cells[i] ?? '';
      });
      return obj;
    });
  } else {
    throw new Error('Only .csv and .json files can be imported.');
  }
  if (rows.length === 0) throw new Error('The file does not contain any readings.');
  return rows.map((row) => normaliseRecord(row || {}));
}
