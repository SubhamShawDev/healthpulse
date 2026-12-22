const Reminder = require('../models/Reminder');
const Appointment = require('../models/Appointment');
const { VITAL_TYPES } = require('./vitals');
const { notify } = require('./notify');

const HOUR = 60 * 60 * 1000;
const CHECK_EVERY_MS = 60 * 1000; // once a minute

// Sends a notification for every reminder that is due, then schedules its next time.
// Exported separately so it can also be run on demand.
async function sendDueReminders() {
  const now = new Date();
  const due = await Reminder.find({ active: true, nextDueAt: { $lte: now } });

  for (const reminder of due) {
    const label = VITAL_TYPES[reminder.vitalType].label.toLowerCase();
    // eslint-disable-next-line no-await-in-loop
    await notify(reminder.user, {
      type: 'reminder',
      title: `Time to measure your ${label}`,
      message: reminder.note || `This is your reminder to measure and record your ${label}.`,
      link: `/vitals?add=${reminder.vitalType}`,
    });

    // Only one notification per run, even if the server was off for a while
    let next = reminder.nextDueAt.getTime();
    while (next <= now.getTime()) next += reminder.intervalHours * HOUR;
    reminder.nextDueAt = new Date(next);
    reminder.lastSentAt = now;
    // eslint-disable-next-line no-await-in-loop
    await reminder.save();
  }
  return due.length;
}

// Story 5: reminds both people about appointments starting within the next hour
async function sendAppointmentReminders() {
  const soon = new Date(Date.now() + HOUR);
  const due = await Appointment.find({ status: 'booked', reminderSent: false, startAt: { $gt: new Date(), $lte: soon } })
    .populate('user', 'name')
    .populate('doctor', 'name');
  for (const appointment of due) {
    const time = appointment.startAt.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    const mode = appointment.mode === 'in-person' ? 'in-person visit' : appointment.mode === 'video' ? 'video call' : 'chat';
    // eslint-disable-next-line no-await-in-loop
    await notify(appointment.user._id, {
      type: 'appointment',
      title: 'Upcoming appointment',
      message: `Your ${mode} with Dr. ${appointment.doctor.name} starts at ${time}.`,
      link: '/appointments',
    });
    // eslint-disable-next-line no-await-in-loop
    await notify(appointment.doctor._id, {
      type: 'appointment',
      title: 'Upcoming appointment',
      message: `Your ${mode} with ${appointment.user.name} starts at ${time}.`,
      link: '/appointments',
    });
    appointment.reminderSent = true;
    // eslint-disable-next-line no-await-in-loop
    await appointment.save();
  }
  return due.length;
}

function startReminderScheduler() {
  setInterval(() => {
    sendDueReminders().catch((error) => console.error('Reminder scheduler error:', error.message));
    sendAppointmentReminders().catch((error) => console.error('Appointment reminder error:', error.message));
  }, CHECK_EVERY_MS);
  console.log('Reminder scheduler started (checks every minute).');
}

module.exports = { startReminderScheduler, sendDueReminders, sendAppointmentReminders };
