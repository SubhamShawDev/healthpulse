const express = require('express');
const { getConversations, getThread, sendMessage, getUnreadCount, downloadAttachment } = require('../controllers/messageController');
const { chatUpload } = require('../middleware/uploadMiddleware');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, authorize('user', 'doctor'));

router.get('/conversations', getConversations);
router.get('/unread/count', getUnreadCount);
router.get('/attachments/:messageId', downloadAttachment);
router.get('/:personId', getThread);
// chatUpload reads an optional file (form field "file") together with the text
router.post('/:personId', chatUpload, sendMessage);

module.exports = router;
