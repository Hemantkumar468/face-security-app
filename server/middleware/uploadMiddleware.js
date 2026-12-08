const multer = require('multer');

const fileFilter = (req, file, cb) => {
  if (file.mimetype && file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    const err = new Error('Only image files are allowed');
    err.status = 400;
    cb(err, false);
  }
};

/**
 * Uses multer.memoryStorage() so uploaded image buffers stay in memory
 * and can be uploaded directly to AWS S3 (serverless/Render compatible).
 */
const uploadAlertSnapshot = multer({
  storage: multer.memoryStorage(),
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
});

module.exports = { uploadAlertSnapshot };
