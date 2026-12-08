require('dotenv').config();
const {
  validateS3Env,
  uploadBufferToS3,
  getPresignedImageUrl,
  deleteFromS3,
} = require('./utils/s3');

/**
 * Small test script to verify AWS S3 upload, presigned URL generation, and cleanup.
 * Run: node test-s3.js
 */
const runTest = async () => {
  if (!validateS3Env()) {
    process.exit(1);
  }

  const tinyBuffer = Buffer.from('Face Security S3 upload test', 'utf-8');

  console.log('1. Uploading tiny test file to S3...');
  const { key, url } = await uploadBufferToS3(tinyBuffer, {
    folder: 'test-uploads',
    contentType: 'text/plain',
    extension: 'txt',
  });
  console.log('Uploaded key:', key);
  console.log('Object URL:', url);

  console.log('2. Generating presigned GET URL...');
  const presignedUrl = await getPresignedImageUrl(key, 300);
  console.log('Presigned URL generated (valid 300s):', presignedUrl.split('?')[0] + '?...');

  console.log('3. Cleaning up test object...');
  await deleteFromS3(key);
  console.log('S3 test passed!');
};

runTest().catch((err) => {
  console.error('S3 test failed:', err.message);
  process.exit(1);
});
