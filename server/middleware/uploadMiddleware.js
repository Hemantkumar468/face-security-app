import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import { isCloudinaryConfigured } from '../services/notificationService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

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
 * Creates a Multer upload middleware.
 * Uses memoryStorage when Cloudinary is configured (no local disk writes),
 * and falls back to diskStorage under server/uploads/<subFolder>/ in local dev.
 */
export const createUpload = (subFolder = '') => {
  let storage;

  if (isCloudinaryConfigured()) {
    storage = multer.memoryStorage();
  } else {
    const uploadDir = path.join(__dirname, '..', 'uploads', subFolder);
    fs.mkdirSync(uploadDir, { recursive: true });

    storage = multer.diskStorage({
      destination: (req, file, cb) => {
        cb(null, uploadDir);
      },
      filename: (req, file, cb) => {
        const ext = path.extname(file.originalname) || '.jpg';
        const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
        cb(null, uniqueName);
      },
    });
  }

  return multer({
    storage,
    fileFilter,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  });
};

// Upload middleware for stranger alert snapshots
export const uploadAlertSnapshot = createUpload('alerts');
