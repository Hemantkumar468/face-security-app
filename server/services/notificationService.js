const twilio = require('twilio');

const WHATSAPP_E164_REGEX = /^whatsapp:\+[1-9]\d{6,14}$/;

/**
 * Masks a WhatsApp number for safe startup logging (never exposes full number/secrets).
 */
const maskWhatsAppNumber = (val) => {
  if (!val || val.length < 12) return 'invalid';
  return `${val.slice(0, 12)}***${val.slice(-2)}`;
};

/**
 * Checks whether Twilio WhatsApp credentials and phone formats are valid.
 */
const isTwilioConfigured = () =>
  Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_WHATSAPP_FROM &&
      process.env.WHATSAPP_TO &&
      WHATSAPP_E164_REGEX.test(process.env.TWILIO_WHATSAPP_FROM.trim()) &&
      WHATSAPP_E164_REGEX.test(process.env.WHATSAPP_TO.trim())
  );

/**
 * Validates Twilio phone numbers and logs non-secret config status at startup.
 */
const validateTwilioConfig = () => {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const from = process.env.TWILIO_WHATSAPP_FROM?.trim();
  const to = process.env.WHATSAPP_TO?.trim();

  if (!sid || !token || !from || !to) {
    console.warn('[Twilio] Missing one or more env vars (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM, WHATSAPP_TO).');
    return false;
  }

  if (!WHATSAPP_E164_REGEX.test(from)) {
    console.error(`[Twilio Config Error] Invalid TWILIO_WHATSAPP_FROM format. Expected "whatsapp:+<countrycode><number>".`);
    return false;
  }

  if (!WHATSAPP_E164_REGEX.test(to)) {
    console.error(`[Twilio Config Error] Invalid WHATSAPP_TO format. Expected "whatsapp:+<countrycode><number>".`);
    return false;
  }

  console.log(
    `[Twilio] Validated | from=${maskWhatsAppNumber(from)} | to=${maskWhatsAppNumber(to)}`
  );
  return true;
};

/**
 * Formats Twilio error with its numeric code and message.
 */
const formatTwilioError = (err) => {
  const codePart = err.code ? `[Code ${err.code}] ` : '';
  return `${codePart}${err.message || 'Unknown Twilio error'}`;
};

/**
 * Sends a WhatsApp alert via Twilio.
 * 1. If a valid HTTPS imageUrl is provided, tries sending with { from, to, body, mediaUrl }.
 * 2. If imageUrl is missing OR media send fails (e.g. trial parameter limit),
 *    automatically falls back to text-only { from, to, body }.
 */
const sendWhatsAppAlert = async ({ imageUrl, createdAt }) => {
  if (!isTwilioConfigured()) {
    console.warn('[Twilio] Not configured or invalid phone format; skipping WhatsApp alert.');
    return { skipped: true, reason: 'Twilio WhatsApp env vars missing or invalid' };
  }

  const from = process.env.TWILIO_WHATSAPP_FROM.trim();
  const to = process.env.WHATSAPP_TO.trim();
  const client = twilio(
    process.env.TWILIO_ACCOUNT_SID.trim(),
    process.env.TWILIO_AUTH_TOKEN.trim()
  );

  const formattedTime = new Date(createdAt || Date.now()).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
  });
  const body = `ALERT: Unknown person detected at ${formattedTime}`;

  const hasValidHttpsMedia = Boolean(
    imageUrl && typeof imageUrl === 'string' && imageUrl.startsWith('https://')
  );

  // Attempt 1: Send with mediaUrl if available
  if (hasValidHttpsMedia) {
    const mediaParams = { from, to, body, mediaUrl: [imageUrl] };
    console.log(
      `[Twilio] Sending WhatsApp alert with params: ${Object.keys(mediaParams).join(', ')} | from=${maskWhatsAppNumber(from)} | to=${maskWhatsAppNumber(to)}`
    );

    try {
      await client.messages.create(mediaParams);
      return { skipped: false, fallbackUsed: false, mediaError: '' };
    } catch (mediaErr) {
      const formattedMediaErr = formatTwilioError(mediaErr);
      console.warn(`[Twilio] Media send failed (${formattedMediaErr}). Falling back to text-only...`);

      // Attempt 2: Text-only fallback (only from, to, body)
      const textParams = { from, to, body };
      console.log(`[Twilio] Sending text-only fallback with params: ${Object.keys(textParams).join(', ')}`);
      await client.messages.create(textParams);

      return {
        skipped: false,
        fallbackUsed: true,
        mediaError: formattedMediaErr,
      };
    }
  }

  // No valid HTTPS imageUrl: send text-only directly
  const textParams = { from, to, body };
  console.log(
    `[Twilio] No valid HTTPS imageUrl; sending text-only with params: ${Object.keys(textParams).join(', ')}`
  );
  await client.messages.create(textParams);
  return { skipped: false, fallbackUsed: true, mediaError: 'Image URL missing' };
};

/**
 * Sends a test WhatsApp message to verify Twilio configuration (text-only: from, to, body).
 */
const sendTestWhatsApp = async () => {
  if (!isTwilioConfigured()) {
    const err = new Error(
      'Twilio WhatsApp is not configured or phone format is invalid. Use whatsapp:+<countrycode><number> in server/.env.'
    );
    err.status = 400;
    throw err;
  }

  const from = process.env.TWILIO_WHATSAPP_FROM.trim();
  const to = process.env.WHATSAPP_TO.trim();
  const client = twilio(
    process.env.TWILIO_ACCOUNT_SID.trim(),
    process.env.TWILIO_AUTH_TOKEN.trim()
  );

  const params = {
    from,
    to,
    body: 'Test alert from Face Security',
  };
  console.log(`[Twilio] Sending test WhatsApp with params: ${Object.keys(params).join(', ')}`);

  try {
    await client.messages.create(params);
  } catch (err) {
    if (err.code === 21654) {
      const friendly = new Error(
        '[Code 21654] Twilio WhatsApp Sandbox session not active. Send your Twilio Sandbox "join <code-word>" message from WhatsApp first.'
      );
      friendly.status = 400;
      throw friendly;
    }
    throw err;
  }
};

module.exports = {
  isTwilioConfigured,
  validateTwilioConfig,
  formatTwilioError,
  sendWhatsAppAlert,
  sendTestWhatsApp,
};
