// All validation rules for user data live in this one file,
// so the same rules are used by registration, profile editing and admin actions.

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_REGEX = /^[A-Za-z][A-Za-z .'-]{1,49}$/;
// At least 8 characters, with at least one letter and one number
const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/;
const CONDITION_REGEX = /^[A-Za-z0-9][A-Za-z0-9 ()',.\-/]{1,59}$/;

const GENDERS = ['Male', 'Female', 'Other'];
const SPECIALIZATIONS = [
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

const LIMITS = {
  age: { min: 1, max: 120 },
  height: { min: 50, max: 250 }, // centimetres
  weight: { min: 2, max: 400 }, // kilograms
  experienceYears: { min: 0, max: 60 },
  maxConditions: 15,
};

function isEmpty(value) {
  return value === undefined || value === null || String(value).trim() === '';
}

// Checks a number field and returns an error message, or null when valid
function checkNumber(value, label, min, max, mustBeWhole) {
  if (isEmpty(value)) return `${label} is required.`;
  const num = Number(value);
  if (!Number.isFinite(num)) return `${label} must be a number.`;
  if (mustBeWhole && !Number.isInteger(num)) return `${label} must be a whole number.`;
  if (num < min || num > max) return `${label} must be between ${min} and ${max}.`;
  return null;
}

// Removes blank entries and duplicates (ignoring upper/lower case)
function cleanConditions(conditions) {
  if (!Array.isArray(conditions)) return [];
  const seen = new Set();
  const result = [];
  conditions.forEach((item) => {
    const text = String(item || '').trim().replace(/\s+/g, ' ');
    const key = text.toLowerCase();
    if (text && !seen.has(key)) {
      seen.add(key);
      result.push(text);
    }
  });
  return result;
}

function validateName(name) {
  if (isEmpty(name)) return 'Name is required.';
  if (!NAME_REGEX.test(String(name).trim())) {
    return 'Name must be 2-50 characters and contain only letters, spaces, dots, apostrophes or hyphens.';
  }
  return null;
}

function validateEmail(email) {
  if (isEmpty(email)) return 'Email is required.';
  if (!EMAIL_REGEX.test(String(email).trim())) return 'Please enter a valid email address.';
  return null;
}

function validatePassword(password) {
  if (isEmpty(password)) return 'Password is required.';
  if (!PASSWORD_REGEX.test(password)) {
    return 'Password must be 8-64 characters and include at least one letter and one number.';
  }
  return null;
}

// Personal health information (Story 1) - required for every "user" account
function validatePersonalInfo(data) {
  const errors = {};

  const ageError = checkNumber(data.age, 'Age', LIMITS.age.min, LIMITS.age.max, true);
  if (ageError) errors.age = ageError;

  if (isEmpty(data.gender)) errors.gender = 'Gender is required.';
  else if (!GENDERS.includes(data.gender)) errors.gender = 'Please select a valid gender.';

  const heightError = checkNumber(data.height, 'Height (cm)', LIMITS.height.min, LIMITS.height.max, false);
  if (heightError) errors.height = heightError;

  const weightError = checkNumber(data.weight, 'Weight (kg)', LIMITS.weight.min, LIMITS.weight.max, false);
  if (weightError) errors.weight = weightError;

  // The user must either list conditions or confirm they have none, so the profile is never incomplete
  const conditions = cleanConditions(data.medicalConditions);
  const noneConfirmed = data.noKnownConditions === true;
  if (conditions.length === 0 && !noneConfirmed) {
    errors.medicalConditions = 'Add at least one medical condition or tick "I have no known medical conditions".';
  } else if (conditions.length > 0 && noneConfirmed) {
    errors.medicalConditions = 'You cannot list conditions and also confirm you have none.';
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

// Professional information - required for every "doctor" account
function validateDoctorInfo(data) {
  const errors = {};

  if (isEmpty(data.specialization)) errors.specialization = 'Specialization is required.';
  else if (!SPECIALIZATIONS.includes(data.specialization)) errors.specialization = 'Please select a valid specialization.';

  if (isEmpty(data.qualification)) errors.qualification = 'Qualification is required.';
  else if (String(data.qualification).trim().length < 2 || String(data.qualification).trim().length > 100) {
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

  if (isEmpty(data.clinicAddress)) errors.clinicAddress = 'Clinic address is required.';
  else if (String(data.clinicAddress).trim().length < 5 || String(data.clinicAddress).trim().length > 200) {
    errors.clinicAddress = 'Clinic address must be between 5 and 200 characters.';
  }

  if (!isEmpty(data.about) && String(data.about).trim().length > 500) {
    errors.about = 'About must be 500 characters or fewer.';
  }

  return errors;
}

function validateRegistration(data) {
  const errors = {};

  const nameError = validateName(data.name);
  if (nameError) errors.name = nameError;

  const emailError = validateEmail(data.email);
  if (emailError) errors.email = emailError;

  const passwordError = validatePassword(data.password);
  if (passwordError) errors.password = passwordError;

  if (!['user', 'doctor'].includes(data.role)) {
    errors.role = 'Please choose whether you are registering as a user or a doctor.';
    return errors;
  }

  const extraErrors = data.role === 'doctor' ? validateDoctorInfo(data) : validatePersonalInfo(data);
  return { ...errors, ...extraErrors };
}

module.exports = {
  GENDERS,
  SPECIALIZATIONS,
  LIMITS,
  cleanConditions,
  validateName,
  validateEmail,
  validatePassword,
  validatePersonalInfo,
  validateDoctorInfo,
  validateRegistration,
};
