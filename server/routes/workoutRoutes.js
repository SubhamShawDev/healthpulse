const express = require('express');
const {
  getWorkouts,
  getWorkoutStats,
  createWorkout,
  updateWorkout,
  deleteWorkout,
  cheerWorkout,
} = require('../controllers/workoutController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// Fitness tracking is for "user" accounts only
router.use(protect, authorize('user'));

router.get('/', getWorkouts);
router.get('/stats', getWorkoutStats); // must come before "/:id" style routes
router.post('/', createWorkout);
router.put('/:id', updateWorkout);
router.delete('/:id', deleteWorkout);
router.post('/:id/cheers', cheerWorkout);

module.exports = router;
