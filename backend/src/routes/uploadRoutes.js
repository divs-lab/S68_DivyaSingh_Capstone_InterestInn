const express = require('express');
const multer = require('multer');
const upload = require('../middleware/upload');
const { protect } = require('../middleware/auth');

const router = express.Router();
const cloudinaryConfigured = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME
  && process.env.CLOUDINARY_API_KEY
  && process.env.CLOUDINARY_API_SECRET
);

function requireCloudinary(req, res, next) {
  if (!cloudinaryConfigured) {
    return res.status(503).json({ status: 'fail', error: 'Image uploads are not configured' });
  }
  next();
}

function uploadError(error, req, res, next) {
  if (error instanceof multer.MulterError) {
    return res.status(400).json({ status: 'fail', error: error.message });
  }
  next(error);
}

router.post('/single', protect, requireCloudinary, upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ status: 'fail', error: 'Choose an image to upload' });
  }
  res.status(201).json({ status: 'success', fileUrl: req.file.path });
}, uploadError);

router.post('/multiple', protect, requireCloudinary, upload.array('files', 5), (req, res) => {
  if (!req.files.length) {
    return res.status(400).json({ status: 'fail', error: 'Choose at least one image to upload' });
  }
  res.status(201).json({ status: 'success', fileUrls: req.files.map((file) => file.path) });
}, uploadError);

module.exports = router;
