const twilio = require('twilio');

/**
 * Checks whether Twilio WhatsApp credentials are configured in environment variables.
 */
const isTwilioConfigured = () =>
  Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_WHATSAPP_FROM &&
      process.env.WHATSAPP_TO
  );

/**
 * Sends a WhatsApp alert via Twilio with the S3 presigned imageUrl.
 * Skips gracefully with a warning if Twilio env vars are missing.
 */
const sendWhatsAppAlert = async ({ imageUrl, createdAt }) => {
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
        'Twilio WhatsApp Sandbox session not active (code 21654). Send your Twilio Sandbox "join <code-word>" message from your WhatsApp first.'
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
const sendTestWhatsApp = async () => {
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
        'Twilio WhatsApp Sandbox session not active (code 21654). Send your Twilio Sandbox "join <code-word>" message from your WhatsApp first.'
      );
      friendly.status = 400;
      throw friendly;
    }
    throw err;
  }
};

module.exports = {
  isTwilioConfigured,
  sendWhatsAppAlert,
  sendTestWhatsApp,
};
