const express = require('express');
const {
  getConnections,
  sendRequest,
  acceptRequest,
  removeConnection,
  getFriendActivity,
} = require('../controllers/connectionController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, authorize('user'));

router.get('/', getConnections);
router.post('/', sendRequest);
router.get('/friends/:friendId/activity', getFriendActivity);
router.patch('/:id/accept', acceptRequest);
router.delete('/:id', removeConnection);

module.exports = router;
