const express = require('express');
const { getDocuments, uploadDocument, deleteDocument, downloadDocument } = require('../controllers/documentController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { documentUpload } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', authorize('user'), getDocuments);
router.post('/', authorize('user'), documentUpload, uploadDocument);
router.delete('/:id', authorize('user'), deleteDocument);
router.get('/:id/file', authorize('user', 'doctor'), downloadDocument); // doctors: only if shared

module.exports = router;
