import { v2 as cloudinary } from 'cloudinary';

let configured = false;

/**
 * Configures and returns the Cloudinary v2 client lazily so env vars
 * are guaranteed to be loaded by dotenv before reading process.env.
 */
export const getCloudinary = () => {
  if (!configured) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
    configured = true;
  }
  return cloudinary;
};
