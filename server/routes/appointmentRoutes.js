const express = require('express');
const {
  bookAppointment,
  getAppointments,
  getAppointment,
  cancelAppointment,
  completeAppointment,
} = require('../controllers/appointmentController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, authorize('user', 'doctor'));

router.get('/', getAppointments);
router.post('/', authorize('user'), bookAppointment);
router.get('/:id', getAppointment);
router.patch('/:id/cancel', cancelAppointment);
router.patch('/:id/complete', authorize('doctor'), completeAppointment);

module.exports = router;
