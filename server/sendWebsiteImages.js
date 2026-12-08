require('dotenv').config();
const {
  collectWebsiteImages,
  sendImagesToWhatsApp,
} = require('./services/websiteImageWhatsappService');

const source = process.argv[2] || process.env.WEBSITE_IMAGE_SOURCE;

const run = async () => {
  if (!source) {
    console.error('Usage: node sendWebsiteImages.js <https://your-website.com | ./path/to/images>');
    process.exit(1);
  }

  console.log(`Collecting images from: ${source}`);
  const imageUrls = await collectWebsiteImages(source);

  if (imageUrls.length === 0) {
    console.log('No publicly accessible HTTPS images found.');
    process.exit(0);
  }

  console.log(`Found ${imageUrls.length} unique HTTPS image(s). Sending to WhatsApp...`);
  const summary = await sendImagesToWhatsApp(imageUrls);
  console.log(`Done. Sent: ${summary.sent}, Failed: ${summary.failed}`);
};

run().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
