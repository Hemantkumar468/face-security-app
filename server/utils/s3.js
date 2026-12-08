const crypto = require('crypto');
const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const REQUIRED_S3_VARS = [
  'AWS_REGION',
  'AWS_ACCESS_KEY_ID',
  'AWS_SECRET_ACCESS_KEY',
  'S3_BUCKET',
];

let cachedClient = null;

/**
 * Checks whether all required AWS S3 environment variables are set.
 * Logs a clear error message at startup if any value is missing.
 */
const validateS3Env = () => {
  const missing = REQUIRED_S3_VARS.filter(
    (key) => !process.env[key] || !process.env[key].trim()
  );

  if (missing.length > 0) {
    console.error(
      `[S3 Config Error] Missing required AWS S3 environment variables: ${missing.join(', ')}`
    );
    return false;
  }

  return true;
};

const isS3Configured = () =>
  REQUIRED_S3_VARS.every((key) => Boolean(process.env[key] && process.env[key].trim()));

const getS3Client = () => {
  if (!isS3Configured()) {
    throw new Error(
      'AWS S3 is not configured. Set AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, and S3_BUCKET.'
    );
  }

  if (!cachedClient) {
    cachedClient = new S3Client({
      region: process.env.AWS_REGION.trim(),
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID.trim(),
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY.trim(),
      },
    });
  }

  return cachedClient;
};

/**
 * Extracts the S3 object key from either a raw key ("alerts/uuid.jpg")
 * or a full S3 HTTPS URL ("https://bucket.s3.region.amazonaws.com/alerts/uuid.jpg").
 */
const extractS3Key = (keyOrUrl) => {
  if (!keyOrUrl || typeof keyOrUrl !== 'string') return '';

  if (!keyOrUrl.startsWith('http://') && !keyOrUrl.startsWith('https://')) {
    return keyOrUrl.replace(/^\/+/, '');
  }

  try {
    const parsed = new URL(keyOrUrl);
    if (!parsed.hostname.includes('amazonaws.com')) {
      return '';
    }
    return parsed.pathname.replace(/^\/+/, '');
  } catch {
    return '';
  }
};

/**
 * Uploads an image Buffer to the private S3 bucket with a random UUID filename.
 * Returns { key, url }.
 */
const uploadBufferToS3 = async (
  buffer,
  { folder = 'alerts', contentType = 'image/jpeg', extension = 'jpg' } = {}
) => {
  const client = getS3Client();
  const bucket = process.env.S3_BUCKET.trim();
  const region = process.env.AWS_REGION.trim();
  const cleanFolder = folder.replace(/^\/+|\/+$/g, '');
  const key = `${cleanFolder}/${crypto.randomUUID()}.${extension}`;

  console.log(
    `[S3] Uploading ${buffer.length} bytes (${contentType}) to bucket="${bucket}" region="${region}" key="${key}"`
  );

  await client.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    })
  );

  const url = `https://${bucket}.s3.${region}.amazonaws.com/${key}`;
  console.log(`[S3] Upload succeeded key="${key}"`);
  return { key, url };
};

/**
 * Generates a time-limited presigned GET URL so private S3 images can be
 * viewed by the authenticated React app and fetched by Twilio WhatsApp.
 */
const getPresignedImageUrl = async (keyOrUrl, expiresInSeconds = 3600) => {
  const key = extractS3Key(keyOrUrl);
  if (!key || !isS3Configured()) {
    return keyOrUrl || '';
  }

  const client = getS3Client();
  const command = new GetObjectCommand({
    Bucket: process.env.S3_BUCKET.trim(),
    Key: key,
  });

  return getSignedUrl(client, command, { expiresIn: expiresInSeconds });
};

/**
 * Best-effort deletion of an S3 object given its key or S3 URL.
 */
const deleteFromS3 = async (keyOrUrl) => {
  const key = extractS3Key(keyOrUrl);
  if (!key || !isS3Configured()) return;

  try {
    const client = getS3Client();
    await client.send(
      new DeleteObjectCommand({
        Bucket: process.env.S3_BUCKET.trim(),
        Key: key,
      })
    );
  } catch (err) {
    console.warn('Failed to delete S3 object (ignored):', err.message);
  }
};

module.exports = {
  validateS3Env,
  isS3Configured,
  extractS3Key,
  uploadBufferToS3,
  getPresignedImageUrl,
  deleteFromS3,
};
