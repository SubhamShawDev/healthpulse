const express = require('express');
const { getConversations, getThread, sendMessage, getUnreadCount } = require('../controllers/messageController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, authorize('user', 'doctor'));

router.get('/conversations', getConversations);
router.get('/unread/count', getUnreadCount);
router.get('/:personId', getThread);
router.post('/:personId', sendMessage);

module.exports = router;
