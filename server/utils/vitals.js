// Rules for vital signs (Story 3): which readings exist, which values are realistic,
// and what the typical healthy ranges are for adults.
// The ranges are general reference values (e.g. American Heart Association / ADA).
// Healthpulse only says whether a reading is inside or outside these ranges - it never diagnoses.

const VITAL_TYPES = {
  bloodPressure: { label: 'Blood pressure', unit: 'mmHg' },
  heartRate: { label: 'Heart rate', unit: 'bpm' },
  weight: { label: 'Weight', unit: 'kg' },
  bloodSugar: { label: 'Blood sugar', unit: 'mg/dL' },
  cholesterol: { label: 'Total cholesterol', unit: 'mg/dL' },
};

const SUGAR_CONTEXTS = { fasting: 'Fasting', afterMeal: 'After a meal', random: 'Random' };

// The smallest and largest values we accept. Anything outside is not a realistic reading.
const REALISTIC = {
  systolic: { min: 50, max: 260 },
  diastolic: { min: 30, max: 160 },
  heartRate: { min: 25, max: 250 },
  weight: { min: 2, max: 400 },
  bloodSugar: { min: 20, max: 600 },
  cholesterol: { min: 50, max: 500 },
};

const STATUSES = ['low', 'normal', 'elevated', 'high'];
const MAX_DAYS_IN_PAST = 365;

function isEmpty(value) {
  return value === undefined || value === null || String(value).trim() === '';
}

function checkNumber(value, label, range, mustBeWhole) {
  if (isEmpty(value)) return `${label} is required.`;
  const num = Number(value);
  if (!Number.isFinite(num)) return `${label} must be a number.`;
  if (mustBeWhole && !Number.isInteger(num)) return `${label} must be a whole number.`;
  if (num < range.min || num > range.max) {
    return `${label} must be between ${range.min} and ${range.max}. Please check the reading.`;
  }
  return null;
}

// Checks one reading. Returns { errors, values }.
function validateVital(data) {
  const errors = {};
  const values = {};

  if (isEmpty(data.type)) errors.type = 'Please choose what you measured.';
  else if (!VITAL_TYPES[data.type]) errors.type = 'Please choose a valid vital sign.';
  else {
    values.type = data.type;
    values.unit = VITAL_TYPES[data.type].unit;
  }

  if (values.type === 'bloodPressure') {
    const sysError = checkNumber(data.systolic, 'Systolic (top number)', REALISTIC.systolic, true);
    const diaError = checkNumber(data.diastolic, 'Diastolic (bottom number)', REALISTIC.diastolic, true);
    if (sysError) errors.systolic = sysError;
    if (diaError) errors.diastolic = diaError;
    if (!sysError && !diaError) {
      values.systolic = Number(data.systolic);
      values.diastolic = Number(data.diastolic);
      if (values.diastolic >= values.systolic) {
        errors.diastolic = 'The bottom number (diastolic) must be lower than the top number (systolic).';
      }
    }
  } else if (values.type) {
    const rules = {
      heartRate: { label: 'Heart rate', whole: true },
      weight: { label: 'Weight', whole: false },
      bloodSugar: { label: 'Blood sugar', whole: false },
      cholesterol: { label: 'Cholesterol', whole: false },
    };
    const rule = rules[values.type];
    const valueError = checkNumber(data.value, rule.label, REALISTIC[values.type], rule.whole);
    if (valueError) errors.value = valueError;
    else values.value = Math.round(Number(data.value) * 10) / 10;
  }

  if (values.type === 'bloodSugar') {
    if (isEmpty(data.context)) errors.context = 'Please say when the blood sugar was measured.';
    else if (!SUGAR_CONTEXTS[data.context]) errors.context = 'Please choose fasting, after a meal or random.';
    else values.context = data.context;
  }

  // Date and time of the measurement
  if (isEmpty(data.recordedAt)) errors.recordedAt = 'Date and time are required.';
  else {
    const recordedAt = new Date(data.recordedAt);
    const now = Date.now();
    if (Number.isNaN(recordedAt.getTime())) errors.recordedAt = 'Please enter a valid date and time.';
    else if (recordedAt.getTime() > now + 5 * 60 * 1000) errors.recordedAt = 'The reading cannot be in the future.';
    else if (recordedAt.getTime() < now - MAX_DAYS_IN_PAST * 24 * 60 * 60 * 1000) {
      errors.recordedAt = 'Readings can only be added for the last 365 days.';
    } else values.recordedAt = recordedAt;
  }

  const notes = isEmpty(data.notes) ? '' : String(data.notes).trim();
  if (notes.length > 200) errors.notes = 'Notes must be 200 characters or fewer.';
  else values.notes = notes;

  return { errors, values };
}

// Builds the alert sentence for readings outside the healthy range
function outsideMessage(reading, direction, range, extra = '') {
  return `Your ${reading} is ${direction} the typical healthy range (${range}).${extra} Consider discussing this reading with your doctor.`;
}

// Decides whether a reading is low / normal / elevated / high.
// user is needed for weight (BMI uses the user's height).
// Returns { status, healthyRange, alertMessage }
function assessVital(values, user) {
  switch (values.type) {
    case 'bloodPressure': {
      const { systolic: s, diastolic: d } = values;
      const range = 'below 120/80 mmHg';
      const reading = `blood pressure of ${s}/${d} mmHg`;
      if (s >= 180 || d >= 120) {
        return { status: 'high', healthyRange: range, alertMessage: outsideMessage(reading, 'well above', range, ' This is very high. If you feel unwell, contact a doctor straight away.') };
      }
      if (s >= 130 || d >= 80) return { status: 'high', healthyRange: range, alertMessage: outsideMessage(reading, 'above', range) };
      if (s >= 120) return { status: 'elevated', healthyRange: range, alertMessage: outsideMessage(reading, 'slightly above', range) };
      if (s < 90 || d < 60) return { status: 'low', healthyRange: '90/60 to 120/80 mmHg', alertMessage: outsideMessage(reading, 'below', '90/60 to 120/80 mmHg') };
      return { status: 'normal', healthyRange: range, alertMessage: '' };
    }
    case 'heartRate': {
      const range = '60 to 100 bpm at rest';
      const reading = `resting heart rate of ${values.value} bpm`;
      if (values.value < 60) return { status: 'low', healthyRange: range, alertMessage: outsideMessage(reading, 'below', range, ' A low rate can be normal for very fit people.') };
      if (values.value > 100) return { status: 'high', healthyRange: range, alertMessage: outsideMessage(reading, 'above', range) };
      return { status: 'normal', healthyRange: range, alertMessage: '' };
    }
    case 'weight': {
      const range = 'BMI 18.5 to 24.9';
      if (!user || !user.height) return { status: 'normal', healthyRange: range, alertMessage: '' };
      const bmi = values.value / (user.height / 100) ** 2;
      const reading = `weight of ${values.value} kg (BMI ${bmi.toFixed(1)})`;
      if (bmi < 18.5) return { status: 'low', healthyRange: range, alertMessage: outsideMessage(reading, 'below', range) };
      if (bmi >= 30) return { status: 'high', healthyRange: range, alertMessage: outsideMessage(reading, 'above', range) };
      if (bmi >= 25) return { status: 'elevated', healthyRange: range, alertMessage: outsideMessage(reading, 'slightly above', range) };
      return { status: 'normal', healthyRange: range, alertMessage: '' };
    }
    case 'bloodSugar': {
      const v = values.value;
      const reading = `${SUGAR_CONTEXTS[values.context].toLowerCase()} blood sugar of ${v} mg/dL`;
      if (values.context === 'fasting') {
        const range = '70 to 99 mg/dL when fasting';
        if (v < 70) return { status: 'low', healthyRange: range, alertMessage: outsideMessage(reading, 'below', range) };
        if (v >= 126) return { status: 'high', healthyRange: range, alertMessage: outsideMessage(reading, 'above', range) };
        if (v >= 100) return { status: 'elevated', healthyRange: range, alertMessage: outsideMessage(reading, 'slightly above', range) };
        return { status: 'normal', healthyRange: range, alertMessage: '' };
      }
      const range = '70 to 139 mg/dL';
      if (v < 70) return { status: 'low', healthyRange: range, alertMessage: outsideMessage(reading, 'below', range) };
      if (v >= 200) return { status: 'high', healthyRange: range, alertMessage: outsideMessage(reading, 'above', range) };
      if (v >= 140) return { status: 'elevated', healthyRange: range, alertMessage: outsideMessage(reading, 'slightly above', range) };
      return { status: 'normal', healthyRange: range, alertMessage: '' };
    }
    case 'cholesterol': {
      const range = 'below 200 mg/dL';
      const reading = `total cholesterol of ${values.value} mg/dL`;
      if (values.value >= 240) return { status: 'high', healthyRange: range, alertMessage: outsideMessage(reading, 'above', range) };
      if (values.value >= 200) return { status: 'elevated', healthyRange: range, alertMessage: outsideMessage(reading, 'slightly above', range) };
      return { status: 'normal', healthyRange: range, alertMessage: '' };
    }
    default:
      return { status: 'normal', healthyRange: '', alertMessage: '' };
  }
}

// "128/82 mmHg", "72 bpm", "64.5 kg"
function formatReading(vital) {
  if (vital.type === 'bloodPressure') return `${vital.systolic}/${vital.diastolic} mmHg`;
  return `${vital.value} ${VITAL_TYPES[vital.type].unit}`;
}

// Reminder intervals the user can choose (in hours)
const REMINDER_INTERVALS = [4, 6, 8, 12, 24, 48, 168];

module.exports = {
  VITAL_TYPES,
  SUGAR_CONTEXTS,
  REALISTIC,
  STATUSES,
  REMINDER_INTERVALS,
  validateVital,
  assessVital,
  formatReading,
};
