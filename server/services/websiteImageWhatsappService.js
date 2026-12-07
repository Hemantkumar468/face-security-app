import fs from 'fs';
import path from 'path';
import twilio from 'twilio';
import { isCloudinaryConfigured, uploadSnapshot } from './notificationService.js';

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const DEFAULT_DELAY_MS = 1200;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Extracts, resolves, validates, and deduplicates image URLs from an HTML string.
 * Filters out data URIs, blob URLs, and non-HTTPS URLs (since Twilio requires
 * publicly accessible HTTPS URLs for mediaUrl).
 */
export const extractImageUrlsFromHtml = (html, baseUrl) => {
  const seen = new Set();
  const rawCandidates = [];

  // Match <img src="..."> and <img data-src="...">
  const imgAttrRegex = /<img\b[^>]*?\b(?:src|data-src)\s*=\s*["']([^"']+)["'][^>]*>/gi;
  let match;
  while ((match = imgAttrRegex.exec(html)) !== null) {
    rawCandidates.push(match[1]);
  }

  // Match <meta property="og:image" content="...">
  const ogRegex = /<meta\b[^>]*property\s*=\s*["']og:image["'][^>]*content\s*=\s*["']([^"']+)["'][^>]*>/gi;
  while ((match = ogRegex.exec(html)) !== null) {
    rawCandidates.push(match[1]);
  }

  for (const raw of rawCandidates) {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('blob:') || trimmed.startsWith('javascript:')) {
      continue;
    }

    try {
      const resolved = new URL(trimmed, baseUrl);
      if (resolved.protocol !== 'https:') {
        console.warn(`Skipping non-HTTPS image URL (Twilio requires HTTPS): ${resolved.href}`);
        continue;
      }
      seen.add(resolved.href);
    } catch {
      // Ignore malformed URLs
    }
  }

  return Array.from(seen);
};

/**
 * Collects publicly accessible HTTPS image URLs from either:
 * - A website URL (https://...)
 * - A local folder path (uploads images to Cloudinary to obtain HTTPS URLs)
 */
export const collectWebsiteImages = async (source) => {
  if (!source || typeof source !== 'string') {
    throw new Error('Please provide a website URL or local folder path.');
  }

  const trimmed = source.trim();

  if (/^https?:\/\//i.test(trimmed)) {
    const response = await fetch(trimmed);
    if (!response.ok) {
      throw new Error(`Failed to fetch website (${response.status} ${response.statusText})`);
    }
    const html = await response.text();
    return extractImageUrlsFromHtml(html, trimmed);
  }

  // Local folder mode: upload local images to Cloudinary so Twilio gets HTTPS URLs
  const resolvedDir = path.resolve(trimmed);
  if (!fs.existsSync(resolvedDir) || !fs.statSync(resolvedDir).isDirectory()) {
    throw new Error(`Folder does not exist: ${resolvedDir}`);
  }

  if (!isCloudinaryConfigured()) {
    throw new Error(
      'Cloudinary env vars are required to upload local folder images for Twilio mediaUrl.'
    );
  }

  const entries = fs.readdirSync(resolvedDir, { withFileTypes: true });
  const imageFiles = entries
    .filter((entry) => entry.isFile() && IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase()))
    .map((entry) => path.join(resolvedDir, entry.name));

  const urls = [];
  for (const filePath of imageFiles) {
    const secureUrl = await uploadSnapshot(filePath, 'face-security/website-images');
    if (secureUrl && secureUrl.startsWith('https://')) {
      urls.push(secureUrl);
    }
  }

  return Array.from(new Set(urls));
};

/**
 * Sends a list of HTTPS image URLs one by one to WhatsApp via Twilio,
 * with a short delay between messages to avoid rate limits or out-of-order delivery.
 */
export const sendImagesToWhatsApp = async (imageUrls, { delayMs = DEFAULT_DELAY_MS } = {}) => {
  const accountSid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_WHATSAPP_FROM;
  const to = process.env.WHATSAPP_TO;

  if (!accountSid || !authToken || !from || !to) {
    throw new Error(
      'Missing Twilio env vars. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM, and WHATSAPP_TO in .env.'
    );
  }

  const client = twilio(accountSid, authToken);
  const results = { sent: 0, failed: 0 };

  for (let i = 0; i < imageUrls.length; i += 1) {
    const url = imageUrls[i];
    try {
      await client.messages.create({
        from,
        to,
        body: `Image ${i + 1} of ${imageUrls.length}: ${url}`,
        mediaUrl: [url],
      });
      results.sent += 1;
      console.log(`[${i + 1}/${imageUrls.length}] Sent: ${url}`);
    } catch (err) {
      results.failed += 1;
      if (err.code === 21654) {
        console.error(
          `[${i + 1}/${imageUrls.length}] Twilio sandbox session error (21654): Send "join twilio-trial" from WhatsApp to +1 737 250 8034, then retry.`
        );
      } else {
        console.error(`[${i + 1}/${imageUrls.length}] Failed (${url}): ${err.message}`);
      }
    }

    if (i < imageUrls.length - 1 && delayMs > 0) {
      await sleep(delayMs);
    }
  }

  return results;
};
