const express = require('express');
const { getProfile, updateProfile } = require('../controllers/profileController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

// Every profile route needs a logged-in user
router.use(protect);

router.get('/', getProfile);
router.put('/', updateProfile);

module.exports = router;
