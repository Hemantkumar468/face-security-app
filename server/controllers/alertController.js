import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Alert from '../models/Alert.js';
import {
  isCloudinaryConfigured,
  isTwilioConfigured,
  uploadSnapshot,
  sendWhatsAppAlert,
  sendTestWhatsApp,
  deleteCloudinaryImage,
} from '../services/notificationService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// In-memory timestamp of the last WhatsApp notification for server-side throttling
let lastWhatsAppSentAt = 0;

/**
 * Safely deletes a file on disk without throwing if it is already missing.
 */
const removeFileIfExists = (relativePath) => {
  if (!relativePath) return;

  const normalized = relativePath.replace(/^\/+/, '');
  const fullPath = path.join(__dirname, '..', normalized);

  fs.unlink(fullPath, (err) => {
    if (err && err.code !== 'ENOENT') {
      console.error('Failed to remove snapshot file:', err.message);
    }
  });
};

/**
 * Uploads snapshot to Cloudinary (if configured) and sends WhatsApp notification
 * in the background after POST /api/alerts has already responded to the client.
 */
const processAlertNotification = async (alert, fileSource) => {
  try {
    let imageUrl = '';

    if (isCloudinaryConfigured() && fileSource) {
      imageUrl = (await uploadSnapshot(fileSource)) || '';
    }

    const parsedCooldown = parseInt(process.env.WHATSAPP_COOLDOWN_SECONDS, 10);
    const cooldownSeconds = Number.isFinite(parsedCooldown) && parsedCooldown > 0 ? parsedCooldown : 60;
    const now = Date.now();

    if (now - lastWhatsAppSentAt < cooldownSeconds * 1000) {
      await Alert.findByIdAndUpdate(alert._id, {
        imageUrl,
        notificationStatus: 'skipped',
      });
      return;
    }

    if (!isTwilioConfigured()) {
      console.warn('WhatsApp notification skipped: Twilio env vars are not configured.');
      await Alert.findByIdAndUpdate(alert._id, {
        imageUrl,
        notificationStatus: 'skipped',
      });
      return;
    }

    lastWhatsAppSentAt = now;

    const result = await sendWhatsAppAlert({
      imageUrl,
      createdAt: alert.createdAt,
    });

    await Alert.findByIdAndUpdate(alert._id, {
      imageUrl,
      notificationStatus: result.skipped ? 'skipped' : 'sent',
      notificationError: '',
    });
  } catch (err) {
    console.error('Background alert notification failed:', err.message);
    try {
      await Alert.findByIdAndUpdate(alert._id, {
        notificationStatus: 'failed',
        notificationError: err.message || 'Notification failed',
      });
    } catch (updateErr) {
      console.error('Failed to update alert notification status:', updateErr.message);
    }
  }
};

/**
 * POST /api/alerts
 * Saves a stranger snapshot (Cloudinary memory upload when configured, or local
 * disk fallback in dev), responds immediately, and triggers WhatsApp in background.
 */
export const createAlert = async (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({ message: 'Snapshot image file is required' });
  }

  const isMemoryUpload = Boolean(req.file.buffer);
  const snapshotPath = isMemoryUpload ? '' : `/uploads/alerts/${req.file.filename}`;
  const fileSource = isMemoryUpload ? req.file.buffer : req.file.path;

  try {
    const alert = await Alert.create({
      type: 'stranger',
      snapshotPath,
      message: req.body.message || 'Stranger detected by security camera',
      notificationStatus: 'pending',
    });

    res.status(201).json(alert);

    processAlertNotification(alert, fileSource);
    return undefined;
  } catch (err) {
    if (snapshotPath) {
      removeFileIfExists(snapshotPath);
    }
    return next(err);
  }
};

/**
 * GET /api/alerts?limit=50
 * Returns alerts sorted newest first, supporting an optional ?limit= query param.
 */
export const getAlerts = async (req, res, next) => {
  try {
    const parsedLimit = parseInt(req.query.limit, 10);
    const limit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 200) : 50;

    const alerts = await Alert.find().sort({ createdAt: -1 }).limit(limit);
    return res.status(200).json(alerts);
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/alerts/:id
 * Returns a single stranger alert with its full details and snapshot path/URL.
 */
export const getAlertById = async (req, res, next) => {
  try {
    const alert = await Alert.findById(req.params.id);

    if (!alert) {
      return res.status(404).json({ message: 'Stranger alert not found' });
    }

    return res.status(200).json(alert);
  } catch (err) {
    if (err.name === 'CastError') {
      err.status = 400;
      err.message = 'Invalid alert ID';
    }
    return next(err);
  }
};

/**
 * POST /api/alerts/test-notification
 * Sends a test WhatsApp message to verify Twilio configuration.
 */
export const testNotification = async (req, res, next) => {
  try {
    await sendTestWhatsApp();
    return res.status(200).json({ message: 'Test WhatsApp alert sent successfully' });
  } catch (err) {
    return next(err);
  }
};

/**
 * DELETE /api/alerts/:id
 * Deletes an alert record from MongoDB, removes its local snapshot file if any,
 * and best-effort removes its Cloudinary image if imageUrl exists.
 */
export const deleteAlert = async (req, res, next) => {
  try {
    const alert = await Alert.findById(req.params.id);

    if (!alert) {
      return res.status(404).json({ message: 'Alert not found' });
    }

    const snapshotToRemove = alert.snapshotPath;
    const imageUrlToRemove = alert.imageUrl;

    await alert.deleteOne();
    if (snapshotToRemove) {
      removeFileIfExists(snapshotToRemove);
    }
    if (imageUrlToRemove) {
      deleteCloudinaryImage(imageUrlToRemove);
    }

    return res.status(200).json({ message: 'Alert deleted' });
  } catch (err) {
    return next(err);
  }
};
