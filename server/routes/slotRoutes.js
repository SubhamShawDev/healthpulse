const express = require('express');
const { getMySlots, createSlots, deleteSlot } = require('../controllers/slotController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, authorize('doctor'));

router.get('/mine', getMySlots);
router.post('/', createSlots);
router.delete('/:id', deleteSlot);

module.exports = router;
