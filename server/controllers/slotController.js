const mongoose = require('mongoose');
const Slot = require('../models/Slot');
const { MODES } = require('../models/Slot');
const { isApprovedDoctor } = require('../utils/care');

const SLOT_LENGTHS = [15, 20, 30, 45, 60];
const MINUTE = 60 * 1000;

function requireApproved(req, res) {
  if (!isApprovedDoctor(req.user)) {
    res.status(403).json({ success: false, message: 'Your doctor account must be approved by the admin before you can manage slots.' });
    return false;
  }
  return true;
}

// GET /api/slots/mine?from=&to=   (ISO times; default: from now, next 60 days)
async function getMySlots(req, res, next) {
  try {
    if (!requireApproved(req, res)) return undefined;
    const from = req.query.from ? new Date(req.query.from) : new Date(Date.now() - 60 * MINUTE);
    const to = req.query.to ? new Date(req.query.to) : new Date(Date.now() + 60 * 24 * 60 * MINUTE);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to) {
      return res.status(400).json({ success: false, message: 'Please choose a valid date range.' });
    }
    const slots = await Slot.find({ doctor: req.user._id, startAt: { $gte: from, $lte: to } }).sort({ startAt: 1 });
    return res.json({ success: true, slots });
  } catch (error) {
    return next(error);
  }
}

// POST /api/slots   body: { startAt, endAt, slotMinutes, mode }
// Splits the period into slots, e.g. 09:00-11:00 with 30 minutes -> 4 slots.
async function createSlots(req, res, next) {
  try {
    if (!requireApproved(req, res)) return undefined;
    const errors = {};
    const startAt = new Date(req.body.startAt);
    const endAt = new Date(req.body.endAt);
    const slotMinutes = Number(req.body.slotMinutes);

    if (!req.body.startAt || Number.isNaN(startAt.getTime())) errors.startAt = 'Please choose a valid date and start time.';
    else if (startAt.getTime() <= Date.now()) errors.startAt = 'Slots must start in the future.';
    else if (startAt.getTime() > Date.now() + 90 * 24 * 60 * MINUTE) errors.startAt = 'Slots can be opened at most 90 days ahead.';
    if (!req.body.endAt || Number.isNaN(endAt.getTime())) errors.endAt = 'Please choose a valid end time.';
    else if (!errors.startAt && endAt <= startAt) errors.endAt = 'The end time must be after the start time.';
    else if (!errors.startAt && endAt - startAt > 12 * 60 * MINUTE) errors.endAt = 'One batch can cover at most 12 hours.';
    if (!SLOT_LENGTHS.includes(slotMinutes)) errors.slotMinutes = 'Please choose a slot length.';
    if (!MODES.includes(req.body.mode)) errors.mode = 'Please choose chat, video or in-person.';
    if (Object.keys(errors).length === 0 && endAt - startAt < slotMinutes * MINUTE) {
      errors.endAt = `The period is shorter than one ${slotMinutes}-minute slot.`;
    }
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });
    }

    // Build the list of new slots
    const newSlots = [];
    for (let t = startAt.getTime(); t + slotMinutes * MINUTE <= endAt.getTime(); t += slotMinutes * MINUTE) {
      newSlots.push({ doctor: req.user._id, startAt: new Date(t), endAt: new Date(t + slotMinutes * MINUTE), mode: req.body.mode });
    }

    // A doctor cannot be in two places at once: reject overlaps with existing slots
    const overlap = await Slot.findOne({ doctor: req.user._id, startAt: { $lt: endAt }, endAt: { $gt: startAt } });
    if (overlap) {
      return res.status(409).json({
        success: false,
        message: 'These times overlap with slots you have already opened. Please choose a different time.',
      });
    }

    const created = await Slot.insertMany(newSlots);
    return res.status(201).json({ success: true, message: `${created.length} slot(s) opened for booking.`, slots: created });
  } catch (error) {
    return next(error);
  }
}

// DELETE /api/slots/:id   - only slots that nobody has booked
async function deleteSlot(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: 'Slot not found.' });
    const slot = await Slot.findOne({ _id: req.params.id, doctor: req.user._id });
    if (!slot) return res.status(404).json({ success: false, message: 'Slot not found.' });
    if (slot.status === 'booked') {
      return res.status(400).json({ success: false, message: 'This slot is booked. Cancel the appointment first.' });
    }
    await slot.deleteOne();
    return res.json({ success: true, message: 'Slot removed.' });
  } catch (error) {
    return next(error);
  }
}

module.exports = { getMySlots, createSlots, deleteSlot, SLOT_LENGTHS };
