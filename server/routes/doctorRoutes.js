const express = require('express');
const { getDoctors, getDoctor, addReview } = require('../controllers/doctorController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, authorize('user'));

router.get('/', getDoctors);
router.get('/:id', getDoctor);
router.post('/:id/reviews', addReview);

module.exports = router;
