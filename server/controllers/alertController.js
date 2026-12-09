const Alert = require('../models/Alert');
const {
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
  deleteFromCloudinary,
} = require('../utils/cloudinary');
const {
  isS3Configured,
  uploadBufferToS3,
  getPresignedImageUrl,
  deleteFromS3,
} = require('../utils/s3');
const {
  isTwilioConfigured,
  formatTwilioError,
  sendWhatsAppAlert,
  sendTestWhatsApp,
} = require('../services/notificationService');

// In-memory timestamp of the last WhatsApp notification for server-side throttling
let lastWhatsAppSentAt = 0;

/**
 * Attaches a fresh presigned S3 URL only for S3-stored alerts.
 * Cloudinary URLs are already directly viewable HTTPS URLs.
 */
const attachSignedSnapshotUrl = async (alertDoc) => {
  const obj = alertDoc.toObject ? alertDoc.toObject() : { ...alertDoc };
  const s3Ref = obj.snapshotKey || obj.snapshotUrl;
  if (
    s3Ref &&
    isS3Configured() &&
    (!obj.snapshotUrl || obj.snapshotUrl.includes('amazonaws.com'))
  ) {
    try {
      obj.snapshotUrl = await getPresignedImageUrl(s3Ref);
    } catch (err) {
      console.warn('Failed to presign alert snapshot URL:', err.message);
    }
  }
  return obj;
};

/**
 * Sends the WhatsApp notification in the background after the alert
 * has already been saved and returned to the client.
 */
const sendAlertWhatsAppInBackground = async (alertId, mediaUrl, createdAt) => {
  try {
    const parsedCooldown = parseInt(process.env.WHATSAPP_COOLDOWN_SECONDS, 10);
    const cooldownSeconds = Number.isFinite(parsedCooldown) && parsedCooldown > 0 ? parsedCooldown : 60;
    const now = Date.now();

    if (now - lastWhatsAppSentAt < cooldownSeconds * 1000) {
      await Alert.findByIdAndUpdate(alertId, { notificationStatus: 'skipped' });
      return;
    }

    if (!isTwilioConfigured()) {
      await Alert.findByIdAndUpdate(alertId, {
        notificationStatus: 'skipped',
        notificationError: 'Twilio WhatsApp env vars missing or invalid',
        whatsappError: 'Twilio WhatsApp env vars missing or invalid',
      });
      return;
    }

    lastWhatsAppSentAt = now;

    const result = await sendWhatsAppAlert({
      imageUrl: mediaUrl,
      createdAt,
    });

    await Alert.findByIdAndUpdate(alertId, {
      notificationStatus: result.skipped ? 'skipped' : 'sent',
      notificationError: '',
      whatsappError: result.fallbackUsed && result.mediaError
        ? `Text-only fallback sent (media error: ${result.mediaError})`
        : '',
    });
  } catch (err) {
    const realError = formatTwilioError(err);
    console.error('Background WhatsApp alert failed:', realError);
    await Alert.findByIdAndUpdate(alertId, {
      notificationStatus: 'failed',
      notificationError: realError,
      whatsappError: realError,
    }).catch((e) => console.error('Failed to update alert status:', e.message));
  }
};

/**
 * POST /api/alerts
 * Uploads the in-memory snapshot buffer to Cloudinary (when configured) or AWS S3,
 * saves the alert in MongoDB (even if upload fails), and triggers WhatsApp in background.
 */
const createAlert = async (req, res, next) => {
  console.log(
    `[Alerts] POST /api/alerts received | hasFile=${Boolean(req.file)} | bytes=${req.file?.buffer?.length || 0}`
  );

  if (!req.file || !req.file.buffer) {
    console.warn('[Alerts] Rejected: missing snapshot file buffer');
    return res.status(400).json({ message: 'Snapshot image file is required' });
  }

  let snapshotUrl = '';
  let snapshotKey = '';
  let uploadError = '';
  let mediaUrlForWhatsApp = '';

  try {
    if (isCloudinaryConfigured()) {
      console.log(`[Cloudinary] Uploading ${req.file.buffer.length} bytes to face-security/alerts`);
      const uploaded = await uploadBufferToCloudinary(req.file.buffer, 'face-security/alerts');
      snapshotUrl = uploaded.url;
      snapshotKey = uploaded.publicId;
      mediaUrlForWhatsApp = uploaded.url;
      console.log(`[Cloudinary] Upload succeeded: ${snapshotUrl}`);
    } else {
      const ext = req.file.mimetype === 'image/png' ? 'png' : 'jpg';
      const uploaded = await uploadBufferToS3(req.file.buffer, {
        folder: 'alerts',
        contentType: req.file.mimetype || 'image/jpeg',
        extension: ext,
      });
      snapshotUrl = uploaded.url;
      snapshotKey = uploaded.key;
      mediaUrlForWhatsApp = await getPresignedImageUrl(snapshotKey);
      console.log(`[Alerts] Presigned URL generated for key="${snapshotKey}"`);
    }
  } catch (err) {
    console.error('[Alerts] Snapshot upload failed:', err.message);
    uploadError = err.message || 'Snapshot upload failed';
  }

  try {
    const alert = await Alert.create({
      type: 'stranger',
      snapshotUrl,
      snapshotKey,
      uploadError,
      message: req.body.message || 'Stranger detected by security camera',
      notificationStatus: uploadError ? 'failed' : 'pending',
      notificationError: uploadError ? `Upload failed: ${uploadError}` : '',
    });

    console.log(
      `[Alerts] Saved alert id=${alert._id} | hasSnapshot=${Boolean(snapshotUrl)} | uploadError="${uploadError}"`
    );

    const responsePayload = alert.toObject();
    if (mediaUrlForWhatsApp) {
      responsePayload.snapshotUrl = mediaUrlForWhatsApp;
    }

    res.status(201).json(responsePayload);

    if (!uploadError) {
      sendAlertWhatsAppInBackground(alert._id, mediaUrlForWhatsApp || snapshotUrl, alert.createdAt);
    } else {
      console.warn(`[Alerts] Skipping WhatsApp for alert id=${alert._id} because upload failed.`);
    }
    return undefined;
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/alerts?limit=50
 * Returns alerts sorted newest first (with fresh presigned URLs for S3 objects).
 */
const getAlerts = async (req, res, next) => {
  try {
    const parsedLimit = parseInt(req.query.limit, 10);
    const limit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 200) : 50;

    const alerts = await Alert.find().sort({ createdAt: -1 }).limit(limit);
    const signedAlerts = await Promise.all(alerts.map(attachSignedSnapshotUrl));
    return res.status(200).json(signedAlerts);
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/alerts/:id
 * Returns a single stranger alert (with fresh presigned URL if stored on S3).
 */
const getAlertById = async (req, res, next) => {
  try {
    const alert = await Alert.findById(req.params.id);

    if (!alert) {
      return res.status(404).json({ message: 'Stranger alert not found' });
    }

    const signedAlert = await attachSignedSnapshotUrl(alert);
    return res.status(200).json(signedAlert);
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
const testNotification = async (req, res, next) => {
  try {
    await sendTestWhatsApp();
    return res.status(200).json({ message: 'Test WhatsApp alert sent successfully' });
  } catch (err) {
    return next(err);
  }
};

/**
 * DELETE /api/alerts/:id
 * Permanently deletes an alert record from MongoDB and its image from Cloudinary or S3.
 */
const deleteAlert = async (req, res, next) => {
  try {
    const alert = await Alert.findById(req.params.id);

    if (!alert) {
      return res.status(404).json({ message: 'Alert not found' });
    }

    const urlToRemove = alert.snapshotUrl;
    const keyToRemove = alert.snapshotKey;

    if (urlToRemove && urlToRemove.includes('res.cloudinary.com')) {
      await deleteFromCloudinary(keyToRemove || urlToRemove);
    } else if (keyToRemove || urlToRemove) {
      await deleteFromS3(keyToRemove || urlToRemove);
    }

    await alert.deleteOne();

    return res.status(200).json({ message: 'Alert and photo permanently deleted' });
  } catch (err) {
    return next(err);
  }
};

module.exports = {
  createAlert,
  getAlerts,
  getAlertById,
  testNotification,
  deleteAlert,
};
