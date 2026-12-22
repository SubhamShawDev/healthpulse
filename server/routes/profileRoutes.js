const express = require('express');
const { getProfile, updateProfile, updateSharing } = require('../controllers/profileController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// Every profile route needs a logged-in user
router.use(protect);

router.get('/', getProfile);
router.put('/', updateProfile);
router.put('/sharing', authorize('user'), updateSharing);

module.exports = router;
