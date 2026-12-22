const Reminder = require('../models/Reminder');
const { VITAL_TYPES, REMINDER_INTERVALS } = require('../utils/vitals');

const HOUR = 60 * 60 * 1000;

// If a due time is already in the past, move it forward by the interval until it is in the future
function rollForward(date, intervalHours) {
  let next = new Date(date).getTime();
  const now = Date.now();
  while (next <= now) next += intervalHours * HOUR;
  return new Date(next);
}

function validateReminder(data) {
  const errors = {};
  const values = {};

  if (!VITAL_TYPES[data.vitalType]) errors.vitalType = 'Please choose what to measure.';
  else values.vitalType = data.vitalType;

  const interval = Number(data.intervalHours);
  if (!REMINDER_INTERVALS.includes(interval)) errors.intervalHours = 'Please choose how often to be reminded.';
  else values.intervalHours = interval;

  // startAt = the first time the reminder should go off (sent by the browser in ISO format)
  const startAt = new Date(data.startAt);
  if (!data.startAt || Number.isNaN(startAt.getTime())) errors.startAt = 'Please choose when the first reminder should go off.';
  else if (startAt.getTime() > Date.now() + 365 * 24 * HOUR) errors.startAt = 'The first reminder must be within the next year.';
  else if (values.intervalHours) values.nextDueAt = rollForward(startAt, values.intervalHours);

  const note = String(data.note || '').trim();
  if (note.length > 100) errors.note = 'Note must be 100 characters or fewer.';
  else values.note = note;

  return { errors, values };
}

// GET /api/reminders
async function getReminders(req, res, next) {
  try {
    const reminders = await Reminder.find({ user: req.user._id }).sort({ active: -1, nextDueAt: 1 });
    res.json({ success: true, reminders });
  } catch (error) {
    next(error);
  }
}

// POST /api/reminders
async function createReminder(req, res, next) {
  try {
    const { errors, values } = validateReminder(req.body);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });
    }
    const count = await Reminder.countDocuments({ user: req.user._id });
    if (count >= 20) return res.status(400).json({ success: false, message: 'You can have at most 20 reminders.' });

    const reminder = await Reminder.create({ ...values, user: req.user._id });
    res.status(201).json({ success: true, message: `Reminder set for ${VITAL_TYPES[reminder.vitalType].label.toLowerCase()}.`, reminder });
  } catch (error) {
    next(error);
  }
}

// PUT /api/reminders/:id
async function updateReminder(req, res, next) {
  try {
    const reminder = await Reminder.findOne({ _id: req.params.id, user: req.user._id });
    if (!reminder) return res.status(404).json({ success: false, message: 'Reminder not found.' });

    const { errors, values } = validateReminder(req.body);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });
    }
    Object.assign(reminder, values);
    await reminder.save();
    res.json({ success: true, message: 'Reminder updated.', reminder });
  } catch (error) {
    next(error);
  }
}

// PATCH /api/reminders/:id/toggle - pause or resume
async function toggleReminder(req, res, next) {
  try {
    const reminder = await Reminder.findOne({ _id: req.params.id, user: req.user._id });
    if (!reminder) return res.status(404).json({ success: false, message: 'Reminder not found.' });

    reminder.active = !reminder.active;
    if (reminder.active) reminder.nextDueAt = rollForward(reminder.nextDueAt, reminder.intervalHours);
    await reminder.save();
    res.json({ success: true, message: reminder.active ? 'Reminder resumed.' : 'Reminder paused.', reminder });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/reminders/:id
async function deleteReminder(req, res, next) {
  try {
    const reminder = await Reminder.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!reminder) return res.status(404).json({ success: false, message: 'Reminder not found.' });
    res.json({ success: true, message: 'Reminder deleted.' });
  } catch (error) {
    next(error);
  }
}

module.exports = { getReminders, createReminder, updateReminder, toggleReminder, deleteReminder, rollForward };
