const jwt = require('jsonwebtoken');
const User = require('../models/User');
const registerCallHandlers = require('./callHandlers');

// Sets up real-time communication with Socket.io.
// Every browser tab connects with its login token; we check the token and put the
// socket in a "room" named after the user id, so the server can send events to one user.
function setupSocket(io) {
  // Runs once for every new connection, before it is accepted
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Please log in.'));
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id).select('name role isActive');
      if (!user || !user.isActive) return next(new Error('Account not available.'));
      socket.data.user = { _id: String(user._id), name: user.name, role: user.role };
      next();
    } catch (error) {
      next(new Error('Your session has expired. Please log in again.'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(socket.data.user._id);
    // Video call signalling (Story 5). Chat messages are sent from messageController.
    registerCallHandlers(io, socket);
  });
}

module.exports = setupSocket;
