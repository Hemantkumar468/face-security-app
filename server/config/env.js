const { validateS3Env, isS3Configured } = require('../utils/s3');

const hasAll = (keys) => keys.every((key) => Boolean(process.env[key] && process.env[key].trim()));

/**
 * Validates required environment variables at startup (after dotenv.config()).
 * Checks AWS S3 variables via validateS3Env() and logs status of optional services
 * without ever printing secret values.
 */
const validateEnv = () => {
  const required = ['MONGO_URI', 'CLIENT_URL'];
  const missing = required.filter((key) => !process.env[key] || !process.env[key].trim());

  if (missing.length > 0) {
    console.error(`Missing required environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }

  // Validate S3 env vars at startup (logs clear error if any of the 4 vars is missing)
  validateS3Env();

  const services = [
    {
      name: 'AWS S3',
      ready: isS3Configured(),
    },
    {
      name: 'Twilio',
      ready: hasAll(['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_WHATSAPP_FROM', 'WHATSAPP_TO']),
    },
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
