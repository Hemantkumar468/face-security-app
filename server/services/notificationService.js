import twilio from 'twilio';
import { getCloudinary } from '../config/cloudinary.js';

const ALERTS_FOLDER = 'face-security/alerts';

/**
 * Checks whether Cloudinary credentials are configured in environment variables.
 */
export const isCloudinaryConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );

/**
 * Checks whether Twilio WhatsApp credentials are configured in environment variables.
 */
export const isTwilioConfigured = () =>
  Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_WHATSAPP_FROM &&
      process.env.WHATSAPP_TO
  );

/**
 * Uploads an image Buffer (from multer memoryStorage), base64 data URL,
 * or local file path to Cloudinary and returns its secure HTTPS URL.
 */
export const uploadSnapshot = async (fileOrBuffer, folder = ALERTS_FOLDER) => {
  if (!isCloudinaryConfigured()) {
    return null;
  }

  const cloudinary = getCloudinary();

  if (Buffer.isBuffer(fileOrBuffer)) {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder, resource_type: 'image' },
        (error, result) => {
          if (error) return reject(error);
          return resolve(result.secure_url);
        }
      );
      stream.end(fileOrBuffer);
    });
  }

  const result = await cloudinary.uploader.upload(fileOrBuffer, {
    folder,
    resource_type: 'image',
  });

  return result.secure_url;
};

/**
 * Sends a WhatsApp alert via Twilio with the uploaded snapshot mediaUrl.
 * Skips gracefully with a warning if Twilio env vars are missing.
 */
export const sendWhatsAppAlert = async ({ imageUrl, createdAt }) => {
  if (!isTwilioConfigured()) {
    console.warn('Twilio WhatsApp env vars are missing; skipping WhatsApp alert.');
    return { skipped: true, reason: 'Twilio WhatsApp env vars not configured' };
  }

  const client = twilio(
    process.env.TWILIO_ACCOUNT_SID,
    process.env.TWILIO_AUTH_TOKEN
  );

  const formattedTime = new Date(createdAt || Date.now()).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
  });

  const messageOptions = {
    from: process.env.TWILIO_WHATSAPP_FROM,
    to: process.env.WHATSAPP_TO,
    body: `ALERT: Unknown person detected at ${formattedTime}`,
  };

  if (imageUrl) {
    messageOptions.mediaUrl = [imageUrl];
  }

  try {
    await client.messages.create(messageOptions);
    return { skipped: false };
  } catch (err) {
    if (err.code === 21654) {
      const friendly = new Error(
        'Twilio WhatsApp Sandbox session not active (code 21654). Send your Twilio Sandbox "join <code-word>" message from your WhatsApp to +1 415 523 8886 first.'
      );
      friendly.status = 400;
      throw friendly;
    }
    throw err;
  }
};

/**
 * Sends a test WhatsApp message to verify Twilio configuration.
 */
export const sendTestWhatsApp = async () => {
  if (!isTwilioConfigured()) {
    const err = new Error(
      'Twilio WhatsApp is not configured. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM, and WHATSAPP_TO in server/.env.'
    );
    err.status = 400;
    throw err;
  }

  const client = twilio(
    process.env.TWILIO_ACCOUNT_SID,
    process.env.TWILIO_AUTH_TOKEN
  );

  try {
    await client.messages.create({
      from: process.env.TWILIO_WHATSAPP_FROM,
      to: process.env.WHATSAPP_TO,
      body: 'Test alert from Face Security',
    });
  } catch (err) {
    if (err.code === 21654) {
      const friendly = new Error(
        'Twilio WhatsApp Sandbox session not active (code 21654). Send your Twilio Sandbox "join <code-word>" message from your WhatsApp to +1 415 523 8886 first.'
      );
      friendly.status = 400;
      throw friendly;
    }
    throw err;
  }
};

/**
 * Best-effort deletion of a Cloudinary image given its secure_url.
 * Ignores errors so record deletion never fails due to Cloudinary.
 */
export const deleteCloudinaryImage = async (imageUrl) => {
  if (!imageUrl || !isCloudinaryConfigured()) return;

  try {
    const match = imageUrl.match(/\/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+$/);
    if (!match || !match[1]) return;

    const cloudinary = getCloudinary();
    await cloudinary.uploader.destroy(match[1], { resource_type: 'image' });
  } catch (err) {
    console.warn('Failed to delete Cloudinary image (ignored):', err.message);
  }
};
