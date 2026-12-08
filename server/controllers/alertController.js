const Alert = require('../models/Alert');
const {
  isS3Configured,
  uploadBufferToS3,
  getPresignedImageUrl,
  deleteFromS3,
} = require('../utils/s3');
const {
  isTwilioConfigured,
  sendWhatsAppAlert,
  sendTestWhatsApp,
} = require('../services/notificationService');

// In-memory timestamp of the last WhatsApp notification for server-side throttling
let lastWhatsAppSentAt = 0;

/**
 * Attaches a fresh presigned S3 URL to an alert document so private bucket
 * images can be viewed securely in the frontend.
 */
const attachSignedSnapshotUrl = async (alertDoc) => {
  const obj = alertDoc.toObject ? alertDoc.toObject() : { ...alertDoc };
  const s3Ref = obj.snapshotKey || obj.snapshotUrl;
  if (s3Ref && isS3Configured()) {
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
        notificationError: 'Twilio WhatsApp env vars not configured',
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
    });
  } catch (err) {
    console.error('Background WhatsApp alert failed:', err.message);
    await Alert.findByIdAndUpdate(alertId, {
      notificationStatus: 'failed',
      notificationError: err.message || 'WhatsApp notification failed',
    }).catch((e) => console.error('Failed to update alert status:', e.message));
  }
};

/**
 * POST /api/alerts
 * Uploads the in-memory snapshot buffer to AWS S3, saves the alert in MongoDB
 * (even if S3 fails, storing the real error), and triggers WhatsApp in background.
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
  let presignedUrl = '';

  try {
    const ext = req.file.mimetype === 'image/png' ? 'png' : 'jpg';
    const uploaded = await uploadBufferToS3(req.file.buffer, {
      folder: 'alerts',
      contentType: req.file.mimetype || 'image/jpeg',
      extension: ext,
    });
    snapshotUrl = uploaded.url;
    snapshotKey = uploaded.key;
    presignedUrl = await getPresignedImageUrl(snapshotKey);
    console.log(`[Alerts] Presigned URL generated for key="${snapshotKey}"`);
  } catch (err) {
    // Do NOT fail POST /api/alerts if S3 fails — still save the alert with uploadError
    console.error('[Alerts] S3 upload failed:', err.message);
    uploadError = err.message || 'S3 upload failed';
  }

  try {
    const alert = await Alert.create({
      type: 'stranger',
      snapshotUrl,
      snapshotKey,
      uploadError,
      message: req.body.message || 'Stranger detected by security camera',
      notificationStatus: uploadError ? 'failed' : 'pending',
      notificationError: uploadError ? `S3 upload failed: ${uploadError}` : '',
    });

    console.log(
      `[Alerts] Saved alert id=${alert._id} | hasSnapshot=${Boolean(snapshotUrl)} | uploadError="${uploadError}"`
    );

    const responsePayload = alert.toObject();
    if (presignedUrl) {
      responsePayload.snapshotUrl = presignedUrl;
    }

    // Respond immediately so the live camera does not wait for Twilio
    res.status(201).json(responsePayload);

    if (!uploadError) {
      sendAlertWhatsAppInBackground(alert._id, presignedUrl || snapshotUrl, alert.createdAt);
    } else {
      console.warn(`[Alerts] Skipping WhatsApp for alert id=${alert._id} because S3 upload failed.`);
    }
    return undefined;
  } catch (err) {
    return next(err);
  }
};

/**
 * GET /api/alerts?limit=50
 * Returns alerts sorted newest first with fresh presigned S3 URLs.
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
 * Returns a single stranger alert with a fresh presigned S3 URL.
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
 * Deletes an alert record from MongoDB and removes its S3 object if present.
 */
const deleteAlert = async (req, res, next) => {
  try {
    const alert = await Alert.findById(req.params.id);

    if (!alert) {
      return res.status(404).json({ message: 'Alert not found' });
    }

    const s3Ref = alert.snapshotKey || alert.snapshotUrl;
    await alert.deleteOne();
    if (s3Ref) {
      deleteFromS3(s3Ref);
    }

    return res.status(200).json({ message: 'Alert deleted' });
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
