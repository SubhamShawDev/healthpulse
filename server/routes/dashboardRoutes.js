const express = require('express');
const { getDashboard, updateWidgets } = require('../controllers/dashboardController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, authorize('user'));

router.get('/', getDashboard);
router.put('/widgets', updateWidgets);

module.exports = router;
