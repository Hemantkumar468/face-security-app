const cloudinary = require('cloudinary').v2;

let configured = false;

const isCloudinaryConfigured = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_CLOUD_NAME.trim() &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_KEY.trim() &&
      process.env.CLOUDINARY_API_SECRET &&
      process.env.CLOUDINARY_API_SECRET.trim()
  );

const getCloudinary = () => {
  if (!configured) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME.trim(),
      api_key: process.env.CLOUDINARY_API_KEY.trim(),
      api_secret: process.env.CLOUDINARY_API_SECRET.trim(),
    });
    configured = true;
  }
  return cloudinary;
};

/**
 * Extracts the Cloudinary public_id from a secure_url or returns raw publicId.
 */
const extractCloudinaryPublicId = (urlOrPublicId) => {
  if (!urlOrPublicId || typeof urlOrPublicId !== 'string') return '';

  if (!urlOrPublicId.startsWith('http://') && !urlOrPublicId.startsWith('https://')) {
    return urlOrPublicId.replace(/^\/+/, '');
  }

  const match = urlOrPublicId.match(/\/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+$/);
  return match && match[1] ? match[1] : '';
};

/**
 * Uploads an image Buffer directly to Cloudinary using upload_stream.
 * Returns { publicId, url }.
 */
const uploadBufferToCloudinary = (buffer, folder = 'face-security/alerts') =>
  new Promise((resolve, reject) => {
    const client = getCloudinary();
    const stream = client.uploader.upload_stream(
      { folder, resource_type: 'image' },
      (error, result) => {
        if (error) return reject(error);
        return resolve({
          publicId: result.public_id,
          url: result.secure_url,
        });
      }
    );
    stream.end(buffer);
  });

/**
 * Permanently deletes an image from Cloudinary (and invalidates CDN cache)
 * given its secure_url or public_id.
 */
const deleteFromCloudinary = async (urlOrPublicId) => {
  if (!urlOrPublicId || !isCloudinaryConfigured()) return { result: 'skipped' };

  const publicId = extractCloudinaryPublicId(urlOrPublicId);
  if (!publicId) return { result: 'invalid_id' };

  const client = getCloudinary();
  const res = await client.uploader.destroy(publicId, {
    resource_type: 'image',
    invalidate: true,
  });

  console.log(`[Cloudinary] Destroyed publicId="${publicId}" result="${res?.result}"`);
  return res;
};

module.exports = {
  isCloudinaryConfigured,
  extractCloudinaryPublicId,
  uploadBufferToCloudinary,
  deleteFromCloudinary,
};
