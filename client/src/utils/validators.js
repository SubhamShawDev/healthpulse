// Frontend validation rules. They match server/utils/validators.js exactly,
// so the user sees mistakes immediately - and the server still checks again.

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_REGEX = /^[A-Za-z][A-Za-z .'-]{1,49}$/;
const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/;
export const CONDITION_REGEX = /^[A-Za-z0-9][A-Za-z0-9 ()',.\-/]{1,59}$/;

export const GENDERS = ['Male', 'Female', 'Other'];
export const SPECIALIZATIONS = [
  'General Physician',
  'Cardiologist',
  'Endocrinologist',
  'Dermatologist',
  'Orthopedic',
  'Pediatrician',
  'Gynecologist',
  'Neurologist',
  'Psychiatrist',
  'Nutritionist',
  'Physiotherapist',
  'Pulmonologist',
  'Other',
];

export const LIMITS = {
  age: { min: 1, max: 120 },
  height: { min: 50, max: 250 },
  weight: { min: 2, max: 400 },
  experienceYears: { min: 0, max: 60 },
  maxConditions: 15,
};

function isEmpty(value) {
  return value === undefined || value === null || String(value).trim() === '';
}

function checkNumber(value, label, min, max, mustBeWhole) {
  if (isEmpty(value)) return `${label} is required.`;
  const num = Number(value);
  if (!Number.isFinite(num)) return `${label} must be a number.`;
  if (mustBeWhole && !Number.isInteger(num)) return `${label} must be a whole number.`;
  if (num < min || num > max) return `${label} must be between ${min} and ${max}.`;
  return null;
}

export function validateName(name) {
  if (isEmpty(name)) return 'Name is required.';
  if (!NAME_REGEX.test(String(name).trim())) {
    return 'Name must be 2-50 characters and contain only letters, spaces, dots, apostrophes or hyphens.';
  }
  return null;
}

export function validateEmail(email) {
  if (isEmpty(email)) return 'Email is required.';
  if (!EMAIL_REGEX.test(String(email).trim())) return 'Please enter a valid email address.';
  return null;
}

export function validatePassword(password) {
  if (isEmpty(password)) return 'Password is required.';
  if (!PASSWORD_REGEX.test(password)) {
    return 'Password must be 8-64 characters and include at least one letter and one number.';
  }
  return null;
}

// Checks one medical condition before it is added to the list
export function validateCondition(text, existing) {
  const value = text.trim().replace(/\s+/g, ' ');
  if (!value) return 'Type a condition before adding it.';
  if (!CONDITION_REGEX.test(value)) {
    return 'Each condition must be 2-60 characters (letters, numbers and simple punctuation).';
  }
  if (existing.some((c) => c.toLowerCase() === value.toLowerCase())) return `"${value}" is already in your list.`;
  if (existing.length >= LIMITS.maxConditions) return `You can add up to ${LIMITS.maxConditions} medical conditions.`;
  return null;
}

export function validatePersonalInfo(data) {
  const errors = {};

  const ageError = checkNumber(data.age, 'Age', LIMITS.age.min, LIMITS.age.max, true);
  if (ageError) errors.age = ageError;

  if (isEmpty(data.gender)) errors.gender = 'Gender is required.';
  else if (!GENDERS.includes(data.gender)) errors.gender = 'Please select a valid gender.';

  const heightError = checkNumber(data.height, 'Height (cm)', LIMITS.height.min, LIMITS.height.max, false);
  if (heightError) errors.height = heightError;

  const weightError = checkNumber(data.weight, 'Weight (kg)', LIMITS.weight.min, LIMITS.weight.max, false);
  if (weightError) errors.weight = weightError;

  const conditions = data.medicalConditions || [];
  if (conditions.length === 0 && !data.noKnownConditions) {
    errors.medicalConditions = 'Add at least one medical condition or tick "I have no known medical conditions".';
  } else if (conditions.length > LIMITS.maxConditions) {
    errors.medicalConditions = `You can add up to ${LIMITS.maxConditions} medical conditions.`;
  } else {
    const bad = conditions.find((c) => !CONDITION_REGEX.test(c));
    if (bad) {
      errors.medicalConditions = `"${bad}" is not valid. Each condition must be 2-60 characters (letters, numbers and simple punctuation).`;
    }
  }

  return errors;
}

export function validateDoctorInfo(data) {
  const errors = {};

  if (isEmpty(data.specialization)) errors.specialization = 'Specialization is required.';
  else if (!SPECIALIZATIONS.includes(data.specialization)) errors.specialization = 'Please select a valid specialization.';

  const qualification = String(data.qualification || '').trim();
  if (!qualification) errors.qualification = 'Qualification is required.';
  else if (qualification.length < 2 || qualification.length > 100) {
    errors.qualification = 'Qualification must be between 2 and 100 characters.';
  }

  const expError = checkNumber(
    data.experienceYears,
    'Years of experience',
    LIMITS.experienceYears.min,
    LIMITS.experienceYears.max,
    true
  );
  if (expError) errors.experienceYears = expError;

  const address = String(data.clinicAddress || '').trim();
  if (!address) errors.clinicAddress = 'Clinic address is required.';
  else if (address.length < 5 || address.length > 200) {
    errors.clinicAddress = 'Clinic address must be between 5 and 200 characters.';
  }

  if (data.about && String(data.about).trim().length > 500) {
    errors.about = 'About must be 500 characters or fewer.';
  }

  return errors;
}

// Moves keyboard focus to the first field that has an error (helps screen-reader and keyboard users)
export function focusFirstError(errors) {
  const firstField = Object.keys(errors)[0];
  if (!firstField) return;
  const element = document.getElementById(`field-${firstField}`);
  if (element) element.focus();
}
