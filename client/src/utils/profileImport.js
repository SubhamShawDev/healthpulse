// Reads a profile file exported from another health app or device (Story 1 - "import").
// Supported formats:
//   JSON:  { "name": "Asha Rao", "age": 34, "gender": "Female", "height": 162, "weight": 58,
//            "medicalConditions": ["Asthma"] }
//   CSV:   first line = column names, second line = values. Separate several
//          conditions with a semicolon, e.g.   Asthma;Hypertension
// Only the fields found in the file are returned. The email address is never imported.

// Different apps use different column names, so we accept a few common ones
const FIELD_NAMES = {
  name: ['name', 'fullname', 'full_name'],
  age: ['age'],
  gender: ['gender', 'sex'],
  height: ['height', 'heightcm', 'height_cm'],
  weight: ['weight', 'weightkg', 'weight_kg'],
  medicalConditions: ['medicalconditions', 'medical_conditions', 'conditions'],
};

function normaliseGender(value) {
  const text = String(value).trim().toLowerCase();
  if (['m', 'male', 'man'].includes(text)) return 'Male';
  if (['f', 'female', 'woman'].includes(text)) return 'Female';
  if (['o', 'other', 'non-binary', 'nonbinary'].includes(text)) return 'Other';
  return String(value).trim(); // left as typed - validation will flag it
}

function toConditionList(value) {
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  return String(value)
    .split(/[;|]/)
    .map((v) => v.trim())
    .filter(Boolean);
}

// Splits one CSV line, keeping commas that are inside "double quotes"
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

function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim() !== '');
  if (lines.length < 2) {
    throw new Error('The CSV file needs a header row and at least one row of values.');
  }
  const headers = splitCsvLine(lines[0]);
  const values = splitCsvLine(lines[1]);
  const record = {};
  headers.forEach((header, index) => {
    record[header] = values[index] ?? '';
  });
  return record;
}

export function parseProfileFile(text, fileName) {
  const lowerName = fileName.toLowerCase();
  let record;

  if (lowerName.endsWith('.json')) {
    try {
      record = JSON.parse(text);
    } catch {
      throw new Error('The JSON file could not be read. Please check that it is valid JSON.');
    }
    if (Array.isArray(record)) record = record[0];
    if (!record || typeof record !== 'object') {
      throw new Error('The JSON file must contain a profile object.');
    }
  } else if (lowerName.endsWith('.csv')) {
    record = parseCsv(text);
  } else {
    throw new Error('Only .json and .csv files can be imported.');
  }

  // Match the file's keys to our field names (ignoring case, spaces and dashes)
  const keyLookup = {};
  Object.keys(record).forEach((key) => {
    keyLookup[key.toLowerCase().replace(/[\s-]/g, '')] = key;
  });

  const result = {};
  Object.entries(FIELD_NAMES).forEach(([field, aliases]) => {
    const alias = aliases.find((a) => keyLookup[a.replace(/[\s-]/g, '')] !== undefined);
    if (!alias) return;
    const raw = record[keyLookup[alias.replace(/[\s-]/g, '')]];
    if (raw === undefined || raw === null || raw === '') return;

    if (field === 'gender') result.gender = normaliseGender(raw);
    else if (field === 'medicalConditions') result.medicalConditions = toConditionList(raw);
    else if (field === 'name') result.name = String(raw).trim();
    else result[field] = String(raw).trim();
  });

  if (Object.keys(result).length === 0) {
    throw new Error(
      'No profile fields were found in this file. Expected columns: name, age, gender, height, weight, medicalConditions.'
    );
  }
  return result;
}
