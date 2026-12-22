const express = require('express');
const { getRecommendations, updateStatus, updateConsent } = require('../controllers/recommendationController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, authorize('user'));

router.get('/', getRecommendations);
router.put('/consent', updateConsent);
router.patch('/:id/status', updateStatus);

module.exports = router;
