const multer = require('multer');
const { storage } = require('../utils/cloudinary');

const upload = multer({
  storage: storage || multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(req, file, callback) {
    if (!file.mimetype.startsWith('image/')) {
      const error = new Error('Only image files can be uploaded');
      error.status = 400;
      return callback(error);
    }
    return callback(null, true);
  }
});

module.exports = upload;