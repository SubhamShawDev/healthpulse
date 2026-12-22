const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

// Creates an upload middleware that saves files in server/uploads/<folder>
// with a random name, and only accepts the given file types and size.
function createUpload({ folder, allowed, maxSizeMb }) {
  const dir = path.join(__dirname, '..', 'uploads', folder);
  fs.mkdirSync(dir, { recursive: true });

  const storage = multer.diskStorage({
    destination: dir,
    filename: (req, file, cb) => {
      const ext = allowed[file.mimetype];
      cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`);
    },
  });

  return multer({
    storage,
    limits: { fileSize: maxSizeMb * 1024 * 1024, files: 1 },
    fileFilter: (req, file, cb) => {
      if (allowed[file.mimetype]) cb(null, true);
      else {
        const error = new Error(`This file type is not allowed. Allowed: ${Object.values(allowed).join(', ')}.`);
        error.statusCode = 400;
        cb(error);
      }
    },
  });
}

// Wraps multer so its errors become friendly JSON messages
function handleUpload(upload, fieldName, maxSizeMb) {
  return (req, res, next) => {
    upload.single(fieldName)(req, res, (error) => {
      if (!error) return next();
      let message = error.message;
      if (error.code === 'LIMIT_FILE_SIZE') message = `The file is too large. The maximum size is ${maxSizeMb} MB.`;
      return res.status(400).json({ success: false, message, errors: { file: message } });
    });
  };
}

const documentUpload = handleUpload(
  createUpload({ folder: 'documents', allowed: { 'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png' }, maxSizeMb: 5 }),
  'file',
  5
);

// Admin uploads for the library: videos (MP4 / WebM) and podcasts (MP3 / WAV / OGG), up to 50 MB
const libraryUpload = handleUpload(
  createUpload({
    folder: 'library',
    allowed: {
      'video/mp4': '.mp4',
      'video/webm': '.webm',
      'audio/mpeg': '.mp3',
      'audio/mp3': '.mp3',
      'audio/wav': '.wav',
      'audio/x-wav': '.wav',
      'audio/ogg': '.ogg',
    },
    maxSizeMb: 50,
  }),
  'file',
  50
);

// ---------------- Chat attachments ----------------
// Files people can send in chat. We check the file EXTENSION (browsers do not always
// send a correct type for Word or Excel files) and we decide the content type ourselves.
// Programs and web pages (.exe, .bat, .js, .html, .svg ...) are never accepted,
// because they could harm the computer of the person who opens them.
const CHAT_FILE_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.txt': 'text/plain',
  '.csv': 'text/csv',
  '.rtf': 'application/rtf',
  '.odt': 'application/vnd.oasis.opendocument.text',
};
const CHAT_MAX_MB = 10;
const CHAT_DIR = path.join(__dirname, '..', 'uploads', 'chat');
fs.mkdirSync(CHAT_DIR, { recursive: true });

const chatUpload = handleUpload(
  multer({
    storage: multer.diskStorage({
      destination: CHAT_DIR,
      filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`);
      },
    }),
    limits: { fileSize: CHAT_MAX_MB * 1024 * 1024, files: 1 },
    fileFilter: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (CHAT_FILE_TYPES[ext]) return cb(null, true);
      const error = new Error('This file type cannot be sent. Allowed: images (JPG, PNG, GIF, WEBP), PDF, Word, Excel, PowerPoint, TXT, CSV, RTF and ODT.');
      return cb(error);
    },
  }),
  'file',
  CHAT_MAX_MB
);

module.exports = { createUpload, handleUpload, documentUpload, libraryUpload, chatUpload, CHAT_FILE_TYPES, CHAT_DIR };
