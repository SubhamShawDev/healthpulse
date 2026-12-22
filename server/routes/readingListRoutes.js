const express = require('express');
const { getReadingList, addToReadingList, updateReadingItem, removeFromReadingList } = require('../controllers/resourceController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, authorize('user', 'doctor'));

router.get('/', getReadingList);
router.post('/:resourceId', addToReadingList);
router.patch('/:resourceId', updateReadingItem);
router.delete('/:resourceId', removeFromReadingList);

module.exports = router;
