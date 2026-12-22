const express = require('express');
const {
  getUsers,
  updateUserStatus,
  updateDoctorApproval,
  deleteUser,
} = require('../controllers/adminController');
const { createResource, updateResource, deleteResource } = require('../controllers/resourceController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { libraryUpload } = require('../middleware/uploadMiddleware');

const router = express.Router();

// Only a logged-in admin can use these routes
router.use(protect, authorize('admin'));

router.get('/users', getUsers);
router.patch('/users/:id/status', updateUserStatus);
router.delete('/users/:id', deleteUser);
router.patch('/doctors/:id/approval', updateDoctorApproval);

// Story 6: manage the health library
router.post('/resources', libraryUpload, createResource);
router.put('/resources/:id', libraryUpload, updateResource);
router.delete('/resources/:id', deleteResource);

module.exports = router;
