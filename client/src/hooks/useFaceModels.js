import { useEffect, useState } from 'react';
import * as faceapi from 'face-api.js';

// Module-level promise so models are only loaded once even if the hook remounts
let modelsLoadPromise = null;

/**
 * Loads the required face-api.js models from /models once.
 * Returns { ready, error } so components know when detection can start.
 */
export function useFaceModels() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const loadModels = async () => {
      try {
        if (!modelsLoadPromise) {
          const MODEL_URL = '/models';
          modelsLoadPromise = Promise.all([
            faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
            faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
            faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
          ]);
        }

        await modelsLoadPromise;

        if (isMounted) {
          setReady(true);
        }
      } catch (err) {
        // Reset cached promise so a retry is possible if loading failed
        modelsLoadPromise = null;
        if (isMounted) {
          setError(err.message || 'Failed to load face recognition models');
        }
      }
    };

    loadModels();

    return () => {
      isMounted = false;
    };
  }, []);

  return { ready, error };
}
