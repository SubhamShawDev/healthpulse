const express = require('express');
const {
  getVitals,
  getSummary,
  getChartData,
  createVital,
  updateVital,
  deleteVital,
  importVitals,
} = require('../controllers/vitalController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect, authorize('user'));

router.get('/', getVitals);
router.get('/summary', getSummary);
router.get('/chart', getChartData);
router.post('/', createVital);
router.post('/import', importVitals);
router.put('/:id', updateVital);
router.delete('/:id', deleteVital);

module.exports = router;
