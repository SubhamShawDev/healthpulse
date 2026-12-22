const express = require('express');
const { getMyShares, saveShare, revokeShare, getPatients, getPatientRecords } = require('../controllers/shareController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

// Doctor side (must come before "/:doctorId")
router.get('/patients', authorize('doctor'), getPatients);
router.get('/patients/:userId', authorize('doctor'), getPatientRecords);

// User side
router.get('/', authorize('user'), getMyShares);
router.put('/:doctorId', authorize('user'), saveShare);
router.delete('/:doctorId', authorize('user'), revokeShare);

module.exports = router;
