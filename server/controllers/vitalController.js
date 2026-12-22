const Vital = require('../models/Vital');
const { VITAL_TYPES, STATUSES, validateVital, assessVital, formatReading } = require('../utils/vitals');
const { notify } = require('../utils/notify');

const MAX_IMPORT_ROWS = 500;

// Builds the MongoDB filter from ?type=&status=&from=&to=  (from/to are ISO date-times)
function buildFilter(userId, query) {
  const filter = { user: userId };
  const errors = {};

  if (query.type) {
    if (!VITAL_TYPES[query.type]) errors.type = 'Unknown vital sign.';
    else filter.type = query.type;
  }
  if (query.status) {
    if (query.status === 'abnormal') filter.status = { $ne: 'normal' };
    else if (STATUSES.includes(query.status)) filter.status = query.status;
    else errors.status = 'Unknown status.';
  }
  const from = query.from ? new Date(query.from) : null;
  const to = query.to ? new Date(query.to) : null;
  if (from && Number.isNaN(from.getTime())) errors.from = 'Please enter a valid "from" date.';
  if (to && Number.isNaN(to.getTime())) errors.to = 'Please enter a valid "to" date.';
  if (!errors.from && !errors.to && from && to && from > to) errors.to = 'The "to" date must be after the "from" date.';
  if (!errors.from && !errors.to && (from || to)) {
    filter.recordedAt = {};
    if (from) filter.recordedAt.$gte = from;
    if (to) filter.recordedAt.$lte = to;
  }
  return { filter, errors };
}

// Keeps the profile weight equal to the newest weight reading,
// so calorie calculations (Story 2) always use the current weight.
// Returns the new weight if the profile changed, otherwise null.
async function syncProfileWeight(user) {
  const latest = await Vital.findOne({ user: user._id, type: 'weight' }).sort({ recordedAt: -1 });
  if (latest && latest.value !== user.weight) {
    user.weight = latest.value;
    await user.save();
    return latest.value;
  }
  return null;
}

// Sends a notification when a reading is outside the healthy range
async function alertIfNeeded(userId, vital) {
  if (vital.status === 'normal') return;
  await notify(userId, {
    type: 'vital_alert',
    title: `${VITAL_TYPES[vital.type].label} outside the healthy range`,
    message: vital.alertMessage,
    link: '/vitals',
  });
}

// GET /api/vitals?type=&status=&from=&to=&page=&limit=&sort=
async function getVitals(req, res, next) {
  try {
    const { filter, errors } = buildFilter(req.user._id, req.query);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Please correct the filters.', errors });
    }
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
    const sort = req.query.sort === 'oldest' ? { recordedAt: 1 } : { recordedAt: -1 };

    const total = await Vital.countDocuments(filter);
    const vitals = await Vital.find(filter).sort(sort).skip((page - 1) * limit).limit(limit);
    res.json({ success: true, vitals, total, page, pages: Math.max(Math.ceil(total / limit), 1) });
  } catch (error) {
    next(error);
  }
}

// GET /api/vitals/summary - latest reading of each type and recent alerts
async function getSummary(req, res, next) {
  try {
    const latest = {};
    for (const type of Object.keys(VITAL_TYPES)) {
      // eslint-disable-next-line no-await-in-loop
      latest[type] = await Vital.findOne({ user: req.user._id, type }).sort({ recordedAt: -1 });
    }

    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const recentAlerts = await Vital.find({ user: req.user._id, status: { $ne: 'normal' }, recordedAt: { $gte: since } })
      .sort({ recordedAt: -1 })
      .limit(5);
    const totalReadings = await Vital.countDocuments({ user: req.user._id });

    res.json({ success: true, latest, recentAlerts, totalReadings });
  } catch (error) {
    next(error);
  }
}

// GET /api/vitals/chart?type=bloodPressure&from=&to=  - all points for a line chart
async function getChartData(req, res, next) {
  try {
    if (!VITAL_TYPES[req.query.type]) {
      return res.status(400).json({ success: false, message: 'Please choose a vital sign for the chart.' });
    }
    const query = { ...req.query, status: '' };
    if (!query.from) query.from = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    const { filter, errors } = buildFilter(req.user._id, query);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Please correct the filters.', errors });
    }
    const points = await Vital.find(filter).sort({ recordedAt: 1 }).limit(1000)
      .select('systolic diastolic value context recordedAt status');
    res.json({ success: true, type: req.query.type, unit: VITAL_TYPES[req.query.type].unit, points });
  } catch (error) {
    next(error);
  }
}

// POST /api/vitals
async function createVital(req, res, next) {
  try {
    const { errors, values } = validateVital(req.body);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });
    }

    const assessment = assessVital(values, req.user);
    const vital = await Vital.create({ ...values, ...assessment, user: req.user._id, source: 'manual' });
    await alertIfNeeded(req.user._id, vital);

    let message = `${VITAL_TYPES[vital.type].label} of ${formatReading(vital)} saved.`;
    if (vital.type === 'weight') {
      const newWeight = await syncProfileWeight(req.user);
      if (newWeight !== null) message += ` Your profile weight is now ${newWeight} kg.`;
    }

    res.status(201).json({ success: true, message, vital, user: req.user });
  } catch (error) {
    next(error);
  }
}

// PUT /api/vitals/:id
async function updateVital(req, res, next) {
  try {
    const vital = await Vital.findOne({ _id: req.params.id, user: req.user._id });
    if (!vital) return res.status(404).json({ success: false, message: 'Reading not found.' });

    const { errors, values } = validateVital(req.body);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });
    }

    const wasWeight = vital.type === 'weight';
    const previousStatus = vital.status;
    // Clear fields that do not belong to the (possibly new) type
    Object.assign(vital, { systolic: null, diastolic: null, value: null, context: null }, values, assessVital(values, req.user));
    await vital.save();
    if (vital.status !== 'normal' && vital.status !== previousStatus) await alertIfNeeded(req.user._id, vital);

    let message = 'Reading updated successfully.';
    if (wasWeight || vital.type === 'weight') {
      const newWeight = await syncProfileWeight(req.user);
      if (newWeight !== null) message += ` Your profile weight is now ${newWeight} kg.`;
    }
    res.json({ success: true, message, vital, user: req.user });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/vitals/:id
async function deleteVital(req, res, next) {
  try {
    const vital = await Vital.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!vital) return res.status(404).json({ success: false, message: 'Reading not found.' });
    if (vital.type === 'weight') await syncProfileWeight(req.user);
    res.json({ success: true, message: 'Reading deleted.', user: req.user });
  } catch (error) {
    next(error);
  }
}

// POST /api/vitals/import   body: { records: [ { type, systolic, diastolic, value, context, recordedAt }, ... ] }
// The browser reads the CSV/JSON file from a device or app and sends the rows here.
// If any row is invalid nothing is saved, and every problem is reported with its row number.
async function importVitals(req, res, next) {
  try {
    const { records } = req.body;
    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ success: false, message: 'The file does not contain any readings.' });
    }
    if (records.length > MAX_IMPORT_ROWS) {
      return res.status(400).json({ success: false, message: `You can import at most ${MAX_IMPORT_ROWS} readings at a time.` });
    }

    const rowErrors = [];
    const docs = [];
    records.forEach((record, index) => {
      const { errors, values } = validateVital(record || {});
      if (Object.keys(errors).length > 0) {
        rowErrors.push({ row: index + 1, errors: Object.values(errors) });
      } else {
        docs.push({ ...values, ...assessVital(values, req.user), user: req.user._id, source: 'import' });
      }
    });

    if (rowErrors.length > 0) {
      return res.status(400).json({
        success: false,
        message: `${rowErrors.length} of ${records.length} row(s) have problems. Nothing was imported - please fix the file and try again.`,
        rowErrors: rowErrors.slice(0, 20),
      });
    }

    await Vital.insertMany(docs);

    const abnormal = docs.filter((d) => d.status !== 'normal');
    if (abnormal.length > 0) {
      await notify(req.user._id, {
        type: 'vital_alert',
        title: 'Imported readings outside the healthy range',
        message: `${abnormal.length} of the ${docs.length} imported readings are outside the typical healthy range. Open your vitals to review them.`,
        link: '/vitals?status=abnormal',
      });
    }

    let message = `${docs.length} reading(s) imported successfully.`;
    if (abnormal.length > 0) message += ` ${abnormal.length} are outside the healthy range.`;
    if (docs.some((d) => d.type === 'weight')) {
      const newWeight = await syncProfileWeight(req.user);
      if (newWeight !== null) message += ` Your profile weight is now ${newWeight} kg.`;
    }

    res.status(201).json({ success: true, message, imported: docs.length, abnormal: abnormal.length, user: req.user });
  } catch (error) {
    next(error);
  }
}

module.exports = { getVitals, getSummary, getChartData, createVital, updateVital, deleteVital, importVitals };
