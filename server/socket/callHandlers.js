const mongoose = require('mongoose');
const Appointment = require('../models/Appointment');

// Video calls (Story 5) use WebRTC: the video goes directly between the two browsers.
// Socket.io is only used for "signalling" - passing the connection details between them.
// Each appointment has its own call room: "call:<appointmentId>".
function registerCallHandlers(io, socket) {
  const me = socket.data.user;

  // Checks that this socket's user is the patient or doctor of the appointment
  async function canJoin(appointmentId) {
    if (!mongoose.isValidObjectId(appointmentId)) return null;
    return Appointment.findOne({
      _id: appointmentId,
      mode: 'video',
      status: { $ne: 'cancelled' },
      $or: [{ user: me._id }, { doctor: me._id }],
    });
  }

  socket.on('call:join', async ({ appointmentId }, reply) => {
    try {
      const appointment = await canJoin(appointmentId);
      if (!appointment) return reply?.({ ok: false, message: 'You cannot join this call.' });
      const opensAt = appointment.startAt.getTime() - 15 * 60 * 1000;
      const closesAt = appointment.endAt.getTime() + 60 * 60 * 1000;
      if (Date.now() < opensAt) return reply?.({ ok: false, message: 'The call opens 15 minutes before the appointment.' });
      if (Date.now() > closesAt) return reply?.({ ok: false, message: 'This call has ended.' });

      const room = `call:${appointmentId}`;
      const others = await io.in(room).fetchSockets();
      if (others.length >= 2) return reply?.({ ok: false, message: 'The call already has two participants.' });

      socket.join(room);
      socket.data.callRoom = room;
      // Tell the person already waiting that someone joined; they will start the connection
      socket.to(room).emit('call:peer-joined', { name: me.name });
      return reply?.({ ok: true, waiting: others.length === 0 });
    } catch (error) {
      return reply?.({ ok: false, message: 'Could not join the call.' });
    }
  });

  // Forward offer / answer / network candidates to the other person in the room
  ['call:offer', 'call:answer', 'call:ice'].forEach((event) => {
    socket.on(event, (data) => {
      if (socket.data.callRoom) socket.to(socket.data.callRoom).emit(event, data);
    });
  });

  function leave() {
    if (socket.data.callRoom) {
      socket.to(socket.data.callRoom).emit('call:peer-left', { name: me.name });
      socket.leave(socket.data.callRoom);
      socket.data.callRoom = null;
    }
  }
  socket.on('call:leave', leave);
  socket.on('disconnect', leave);
}

module.exports = registerCallHandlers;
