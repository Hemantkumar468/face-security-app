import * as faceapi from 'face-api.js';

export const TINY_DETECTOR_OPTIONS = new faceapi.TinyFaceDetectorOptions({
  inputSize: 224,
});

/**
 * Extracts a single 128-number Float32Array face descriptor from a video element
 * using TinyFaceDetector (inputSize 224). Returns null if no face is detected.
 */
export const getFaceDescriptor = async (videoEl) => {
  if (!videoEl) return null;

  const detection = await faceapi
    .detectSingleFace(videoEl, TINY_DETECTOR_OPTIONS)
    .withFaceLandmarks()
    .withFaceDescriptor();

  return detection ? detection.descriptor : null;
};

/**
 * Checks that exactly one face is in the video frame, then returns its
 * Float32Array descriptor. Returns { descriptor, error }.
 */
export const captureSingleFaceSample = async (videoEl) => {
  if (!videoEl) {
    return { descriptor: null, error: 'Camera is not ready' };
  }

  const faces = await faceapi.detectAllFaces(videoEl, TINY_DETECTOR_OPTIONS);

  if (faces.length === 0) {
    return {
      descriptor: null,
      error: 'No face detected. Please look directly at the camera.',
    };
  }

  if (faces.length > 1) {
    return {
      descriptor: null,
      error: 'Multiple faces detected. Only one person should be in the frame.',
    };
  }

  const descriptor = await getFaceDescriptor(videoEl);
  if (!descriptor) {
    return {
      descriptor: null,
      error: 'Could not extract face features. Please try again.',
    };
  }

  return { descriptor, error: null };
};

/**
 * Captures the current video frame as a base64-encoded JPEG data URL.
 */
export const captureJpegBase64 = (videoEl, quality = 0.85) => {
  if (!videoEl || videoEl.readyState < 2) return null;

  const canvas = document.createElement('canvas');
  canvas.width = videoEl.videoWidth || videoEl.clientWidth;
  canvas.height = videoEl.videoHeight || videoEl.clientHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
};
