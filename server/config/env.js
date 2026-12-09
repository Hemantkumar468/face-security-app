const { validateS3Env, isS3Configured } = require('../utils/s3');
const { isCloudinaryConfigured } = require('../utils/cloudinary');
const { validateTwilioConfig } = require('../services/notificationService');

/**
 * Validates required environment variables at startup (after dotenv.config()).
 * Logs status of optional services (Cloudinary, AWS S3, Twilio) without printing secrets.
 */
const validateEnv = () => {
  const required = ['MONGO_URI', 'CLIENT_URL'];
  const missing = required.filter((key) => !process.env[key] || !process.env[key].trim());

  if (missing.length > 0) {
    console.error(`Missing required environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }

  if (!isCloudinaryConfigured()) {
    validateS3Env();
  }

  const twilioReady = validateTwilioConfig();

  const services = [
    { name: 'Cloudinary', ready: isCloudinaryConfigured() },
    { name: 'AWS S3', ready: isS3Configured() },
    { name: 'Twilio', ready: twilioReady },
  ];

  services.forEach(({ name, ready }) => {
    if (ready) {
      console.log(`${name}: configured`);
    } else {
      console.warn(`${name}: missing`);
    }
  });
};

module.exports = { validateEnv };
