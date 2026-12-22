const express = require('express');
const {
  getResources,
  getRecommended,
  getResource,
  saveReview,
  deleteReview,
  updateInterests,
} = require('../controllers/resourceController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// Every logged-in role can browse the library
router.use(protect);

router.get('/', getResources);
router.get('/recommended', getRecommended);
router.put('/interests', authorize('user', 'doctor'), updateInterests);
router.get('/:id', getResource);
router.post('/:id/reviews', authorize('user', 'doctor'), saveReview);
router.delete('/:id/reviews/:reviewId', deleteReview);

module.exports = router;
