const Notification = require('../models/Notification');

// Socket.io server, set once in server.js. When it is set, new notifications
// are also pushed instantly to the user's open browser tabs.
let io = null;

function setSocketServer(socketServer) {
  io = socketServer;
}

function getSocketServer() {
  return io;
}

// Creates a notification for one user.
// Example: notify(userId, { type: 'reminder', title: 'Time to measure', message: '...', link: '/vitals' })
async function notify(userId, { type, title, message, link = '' }) {
  const notification = await Notification.create({ user: userId, type, title, message, link });
  if (io) {
    // Every logged-in socket joins a room named after its user id (see socket/index.js)
    io.to(String(userId)).emit('notification', notification);
  }
  return notification;
}

module.exports = { notify, setSocketServer, getSocketServer };
