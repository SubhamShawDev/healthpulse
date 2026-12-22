const express = require('express');
const {
  getUsers,
  updateUserStatus,
  updateDoctorApproval,
  deleteUser,
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

// Only a logged-in admin can use these routes
router.use(protect, authorize('admin'));

router.get('/users', getUsers);
router.patch('/users/:id/status', updateUserStatus);
router.delete('/users/:id', deleteUser);
router.patch('/doctors/:id/approval', updateDoctorApproval);

module.exports = router;
