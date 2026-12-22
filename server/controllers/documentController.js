const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Document = require('../models/Document');
const DataShare = require('../models/DataShare');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'documents');

// GET /api/documents
async function getDocuments(req, res, next) {
  try {
    const documents = await Document.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json({ success: true, documents });
  } catch (error) {
    next(error);
  }
}

// POST /api/documents   (multipart form: file, title, description)
// The file has already been checked and saved by the upload middleware.
async function uploadDocument(req, res, next) {
  try {
    const errors = {};
    const title = String(req.body.title || '').trim();
    const description = String(req.body.description || '').trim();
    if (!req.file) errors.file = 'Please choose a PDF, JPG or PNG file.';
    if (title.length < 2) errors.title = 'Please give the document a title (at least 2 characters).';
    else if (title.length > 100) errors.title = 'Title must be 100 characters or fewer.';
    if (description.length > 300) errors.description = 'Description must be 300 characters or fewer.';

    if (Object.keys(errors).length > 0) {
      if (req.file) fs.unlink(req.file.path, () => {}); // do not keep the file if the form is invalid
      return res.status(400).json({ success: false, message: 'Please correct the highlighted fields.', errors });
    }

    const count = await Document.countDocuments({ user: req.user._id });
    if (count >= 50) {
      fs.unlink(req.file.path, () => {});
      return res.status(400).json({ success: false, message: 'You can store at most 50 documents. Please delete some first.' });
    }

    const document = await Document.create({
      user: req.user._id,
      title,
      description,
      originalName: req.file.originalname,
      storedName: req.file.filename,
      mimeType: req.file.mimetype,
      size: req.file.size,
    });
    return res.status(201).json({ success: true, message: 'Document uploaded.', document });
  } catch (error) {
    return next(error);
  }
}

// DELETE /api/documents/:id   - also removes it from every share
async function deleteDocument(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: 'Document not found.' });
    const document = await Document.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!document) return res.status(404).json({ success: false, message: 'Document not found.' });
    await DataShare.updateMany({ user: req.user._id }, { $pull: { documents: document._id } });
    fs.unlink(path.join(UPLOAD_DIR, document.storedName), () => {});
    return res.json({ success: true, message: 'Document deleted.' });
  } catch (error) {
    return next(error);
  }
}

// GET /api/documents/:id/file   - the owner, or a doctor the document is actively shared with
async function downloadDocument(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ success: false, message: 'Document not found.' });
    const document = await Document.findById(req.params.id);
    if (!document) return res.status(404).json({ success: false, message: 'Document not found.' });

    let allowed = String(document.user) === String(req.user._id);
    if (!allowed && req.user.role === 'doctor') {
      allowed = Boolean(await DataShare.exists({ user: document.user, doctor: req.user._id, active: true, documents: document._id }));
    }
    if (!allowed) return res.status(403).json({ success: false, message: 'You do not have access to this document.' });

    const filePath = path.join(UPLOAD_DIR, document.storedName);
    if (!fs.existsSync(filePath)) return res.status(404).json({ success: false, message: 'The file is missing on the server.' });
    res.setHeader('Content-Type', document.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(document.originalName)}"`);
    return fs.createReadStream(filePath).pipe(res);
  } catch (error) {
    return next(error);
  }
}

module.exports = { getDocuments, uploadDocument, deleteDocument, downloadDocument, UPLOAD_DIR };
