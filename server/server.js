require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');
const connectDB = require('./config/db');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const setupSocket = require('./socket');
const { setSocketServer } = require('./utils/notify');
const { startReminderScheduler } = require('./utils/reminderScheduler');

const authRoutes = require('./routes/authRoutes');
const profileRoutes = require('./routes/profileRoutes');
const adminRoutes = require('./routes/adminRoutes');
const workoutRoutes = require('./routes/workoutRoutes');
const goalRoutes = require('./routes/goalRoutes');
const connectionRoutes = require('./routes/connectionRoutes');
const vitalRoutes = require('./routes/vitalRoutes');
const reminderRoutes = require('./routes/reminderRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const recommendationRoutes = require('./routes/recommendationRoutes');
const doctorRoutes = require('./routes/doctorRoutes');
const slotRoutes = require('./routes/slotRoutes');
const appointmentRoutes = require('./routes/appointmentRoutes');
const documentRoutes = require('./routes/documentRoutes');
const shareRoutes = require('./routes/shareRoutes');
const messageRoutes = require('./routes/messageRoutes');
const resourceRoutes = require('./routes/resourceRoutes');
const readingListRoutes = require('./routes/readingListRoutes');
const forumRoutes = require('./routes/forumRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const { MEDIA_DIR } = require('./controllers/resourceController');

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const app = express();

// Allow the React app to call this API and read JSON request bodies
app.use(cors({ origin: CLIENT_URL }));
app.use(express.json({ limit: '2mb' }));

// Simple check that the API is running
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'Healthpulse API is running.' });
});

app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/workouts', workoutRoutes);
app.use('/api/goals', goalRoutes);
app.use('/api/connections', connectionRoutes);
app.use('/api/vitals', vitalRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/recommendations', recommendationRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/slots', slotRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/shares', shareRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/resources', resourceRoutes);
app.use('/api/reading-list', readingListRoutes);
app.use('/api/forum', forumRoutes);
app.use('/api/dashboard', dashboardRoutes);
// Library videos and podcasts are public health content, so they are served as plain files
// (a <video> or <audio> tag cannot send a login token)
app.use('/api/media/library', express.static(MEDIA_DIR));

// These two must come after all routes
app.use(notFound);
app.use(errorHandler);

// Express and Socket.io share one HTTP server (and one port)
const httpServer = http.createServer(app);
const io = new Server(httpServer, { cors: { origin: CLIENT_URL } });
setupSocket(io);
setSocketServer(io);

const PORT = process.env.PORT || 5000;

// Connect to MongoDB first, then start listening for requests
connectDB().then(() => {
  httpServer.listen(PORT, () => console.log(`Healthpulse API running on http://localhost:${PORT}`));
  startReminderScheduler();
});
