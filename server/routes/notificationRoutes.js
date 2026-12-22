const express = require('express');
const { getNotifications, markRead, markAllRead, deleteNotification } = require('../controllers/notificationController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

// Every role (user, doctor, admin) can receive notifications
router.use(protect);

router.get('/', getNotifications);
router.patch('/read-all', markAllRead); // must come before "/:id/read"
router.patch('/:id/read', markRead);
router.delete('/:id', deleteNotification);

module.exports = router;
