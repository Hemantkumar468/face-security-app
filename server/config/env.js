/**
 * Reads and validates environment variables at startup (after `import 'dotenv/config'`).
 * Fails fast if required variables are missing or JWT_SECRET is too short in production.
 * Prints only configured/missing status for optional services — never logs values.
 */
const hasAll = (keys) => keys.every((key) => Boolean(process.env[key] && process.env[key].trim()));

export const validateEnv = () => {
  const required = ['MONGO_URI', 'JWT_SECRET', 'CLIENT_URL'];
  const missing = required.filter((key) => !process.env[key] || !process.env[key].trim());

  if (missing.length > 0) {
    console.error(`Missing required environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }

  if (process.env.NODE_ENV === 'production' && process.env.JWT_SECRET.trim().length < 32) {
    console.error('JWT_SECRET must be at least 32 characters long in production');
    process.exit(1);
  }

  // Read all supported env var names (no hardcoded fallback secrets)
  const envSnapshot = {
    PORT: process.env.PORT,
    NODE_ENV: process.env.NODE_ENV,
    MONGO_URI: process.env.MONGO_URI,
    CLIENT_URL: process.env.CLIENT_URL,
    JWT_SECRET: process.env.JWT_SECRET,
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN,
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
    GOOGLE_CALLBACK_URL: process.env.GOOGLE_CALLBACK_URL,
    CLOUDINARY_CLOUD_NAME: process.env.CLOUDINARY_CLOUD_NAME,
    CLOUDINARY_API_KEY: process.env.CLOUDINARY_API_KEY,
    CLOUDINARY_API_SECRET: process.env.CLOUDINARY_API_SECRET,
    AWS_REGION: process.env.AWS_REGION,
    S3_BUCKET: process.env.S3_BUCKET,
    AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID,
    AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY,
    TURN_URL: process.env.TURN_URL,
    TURN_USERNAME: process.env.TURN_USERNAME,
    TURN_CREDENTIAL: process.env.TURN_CREDENTIAL,
    TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID,
    TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN,
    TWILIO_WHATSAPP_FROM: process.env.TWILIO_WHATSAPP_FROM,
    WHATSAPP_TO: process.env.WHATSAPP_TO,
    WHATSAPP_COOLDOWN_SECONDS: process.env.WHATSAPP_COOLDOWN_SECONDS,
  };

  const services = [
    {
      name: 'Cloudinary',
      ready: hasAll(['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']),
    },
    {
      name: 'Twilio',
      ready: hasAll(['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_WHATSAPP_FROM', 'WHATSAPP_TO']),
    },
    {
      name: 'Google OAuth',
      ready: hasAll(['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_CALLBACK_URL']),
    },
    {
      name: 'AWS S3',
      ready: hasAll(['AWS_REGION', 'S3_BUCKET', 'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY']),
    },
    {
      name: 'TURN',
      ready: hasAll(['TURN_URL', 'TURN_USERNAME', 'TURN_CREDENTIAL']),
    },
  ];

  // Log only service status (configured vs missing), never any values
  services.forEach(({ name, ready }) => {
    if (ready) {
      console.log(`${name}: configured`);
    } else {
      console.warn(`${name}: missing`);
    }
  });

  return envSnapshot;
};
