const mongoose = require('mongoose');
const Message = require('../models/Message');
const Appointment = require('../models/Appointment');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const { findAccountById } = require('../utils/accounts');
const { areCareContacts } = require('../utils/care');
const { getSocketServer } = require('../utils/notify');

// The people I can message: everyone I have a non-cancelled appointment with
async function contactIds(me) {
  const field = me.role === 'doctor' ? 'user' : 'doctor';
  const myField = me.role === 'doctor' ? 'doctor' : 'user';
  return Appointment.distinct(field, { [myField]: me._id, status: { $ne: 'cancelled' } });
}

// GET /api/messages/conversations
async function getConversations(req, res, next) {
  try {
    const ids = await contactIds(req.user);
    // A doctor's contacts are patients (users collection); a user's contacts are doctors
    const ContactModel = req.user.role === 'doctor' ? User : Doctor;
    const fields = req.user.role === 'doctor' ? 'name role' : 'name role specialization';
    const people = await ContactModel.find({ _id: { $in: ids }, isActive: true }).select(fields);

    const conversations = [];
    for (const person of people) {
      const between = { $or: [{ from: req.user._id, to: person._id }, { from: person._id, to: req.user._id }] };
      // eslint-disable-next-line no-await-in-loop
      const [last, unread] = await Promise.all([
        Message.findOne(between).sort({ createdAt: -1 }),
        Message.countDocuments({ from: person._id, to: req.user._id, read: false }),
      ]);
      conversations.push({ person, lastMessage: last, unread });
    }
    conversations.sort((a, b) => new Date(b.lastMessage?.createdAt || 0) - new Date(a.lastMessage?.createdAt || 0));
    res.json({ success: true, conversations });
  } catch (error) {
    next(error);
  }
}

// GET /api/messages/:personId   - the conversation (latest 200 messages), marks them read
async function getThread(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.personId)) return res.status(404).json({ success: false, message: 'Conversation not found.' });
    if (!(await areCareContacts(req.user._id, req.params.personId))) {
      return res.status(403).json({ success: false, message: 'You can only message people you have an appointment with.' });
    }
    const account = await findAccountById(req.params.personId);
    // Only send the details the chat screen needs
    const person = account ? { _id: account._id, name: account.name, role: account.role, specialization: account.specialization } : null;
    const messages = await Message.find({
      $or: [{ from: req.user._id, to: req.params.personId }, { from: req.params.personId, to: req.user._id }],
    }).sort({ createdAt: -1 }).limit(200);
    await Message.updateMany({ from: req.params.personId, to: req.user._id, read: false }, { read: true });
    res.json({ success: true, person, messages: messages.reverse() });
  } catch (error) {
    next(error);
  }
}

// POST /api/messages/:personId   body: { text }
async function sendMessage(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.personId)) return res.status(404).json({ success: false, message: 'Conversation not found.' });
    const text = String(req.body.text || '').trim();
    if (!text) return res.status(400).json({ success: false, message: 'Please type a message.' });
    if (text.length > 2000) return res.status(400).json({ success: false, message: 'Messages must be 2000 characters or fewer.' });
    if (!(await areCareContacts(req.user._id, req.params.personId))) {
      return res.status(403).json({ success: false, message: 'You can only message people you have an appointment with.' });
    }

    // Saved in MongoDB first, then delivered instantly with Socket.io
    const message = await Message.create({ from: req.user._id, to: req.params.personId, text });
    const io = getSocketServer();
    if (io) {
      io.to(String(req.params.personId)).emit('message', { message, from: { _id: req.user._id, name: req.user.name } });
      io.to(String(req.user._id)).emit('message', { message, from: { _id: req.user._id, name: req.user.name } });
    }
    res.status(201).json({ success: true, message });
  } catch (error) {
    next(error);
  }
}

// GET /api/messages/unread/count
async function getUnreadCount(req, res, next) {
  try {
    const count = await Message.countDocuments({ to: req.user._id, read: false });
    res.json({ success: true, count });
  } catch (error) {
    next(error);
  }
}

module.exports = { getConversations, getThread, sendMessage, getUnreadCount };
