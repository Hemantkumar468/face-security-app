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
 * Best-effort deletion of a Cloudinary image given its secure_url or public_id.
 */
const deleteFromCloudinary = async (urlOrPublicId) => {
  if (!urlOrPublicId || !isCloudinaryConfigured()) return;

  try {
    let publicId = urlOrPublicId;
    if (urlOrPublicId.startsWith('http://') || urlOrPublicId.startsWith('https://')) {
      const match = urlOrPublicId.match(/\/upload\/(?:v\d+\/)?(.+)\.[a-zA-Z0-9]+$/);
      if (!match || !match[1]) return;
      publicId = match[1];
    }

    const client = getCloudinary();
    await client.uploader.destroy(publicId, { resource_type: 'image' });
  } catch (err) {
    console.warn('Failed to delete Cloudinary image (ignored):', err.message);
  }
};

module.exports = {
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
  deleteFromCloudinary,
};
