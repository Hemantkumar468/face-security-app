import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as faceapi from 'face-api.js';
import { createAlert } from '../services/alertService';
import { TINY_DETECTOR_OPTIONS } from '../utils/faceApi';
import { createPoliceSiren } from '../utils/sirenSound';

const DETECTION_INTERVAL_MS = 500;
const MATCH_THRESHOLD = 0.5;
const MIN_CLEAR_FACE_SCORE = 0.7; // Face must be clearly visible before clicking snapshot
const MIN_CLEAR_FACE_SIZE = 60; // Minimum bounding box width/height in px
const ALARM_STOP_DELAY_MS = 3000;

/**
 * Mobile-first live webcam component with responsive canvas overlay,
 * camera switching (front/back), Screen Wake Lock + auto-resume on unlock,
 * police siren alarm, and single-snapshot alert capture.
 */
export default function CameraView({ persons = [], modelsReady = false }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const intervalRef = useRef(null);
  const isDetectingRef = useRef(false);

  const sirenRef = useRef(null);
  const strangerSnapshotTakenRef = useRef(false);
  const alarmStopTimerRef = useRef(null);
  const isMutedRef = useRef(false);
  const wakeLockRef = useRef(null);
  const shouldMonitorRef = useRef(false);

  const [isCameraOn, setIsCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [alertBanner, setAlertBanner] = useState('');
  const [isMuted, setIsMuted] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [facingMode, setFacingMode] = useState('user');
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);

  // Detect whether the device has more than one camera
  useEffect(() => {
    const checkCameras = async () => {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = devices.filter((d) => d.kind === 'videoinput');
        setHasMultipleCameras(videoInputs.length > 1);
      } catch {
        setHasMultipleCameras(false);
      }
    };
    checkCameras();
  }, [isCameraOn]);

  useEffect(() => {
    isMutedRef.current = isMuted;
    if (sirenRef.current) {
      sirenRef.current.setMuted(isMuted);
    }
  }, [isMuted]);

  useEffect(() => {
    const siren = createPoliceSiren();
    sirenRef.current = siren;

    return () => {
      siren.destroy();
      sirenRef.current = null;
    };
  }, []);

  const faceMatcher = useMemo(() => {
    const labeledDescriptors = persons
      .map((person) => {
        const rawList = Array.isArray(person.descriptors)
          ? person.descriptors
          : Array.isArray(person.descriptor)
            ? [person.descriptor]
            : [];

        const validFloat32 = rawList
          .filter((desc) => Array.isArray(desc) && desc.length === 128)
          .map((desc) => new Float32Array(desc));

        if (validFloat32.length === 0) return null;
        return new faceapi.LabeledFaceDescriptors(person.name, validFloat32);
      })
      .filter(Boolean);

    if (labeledDescriptors.length === 0) {
      return null;
    }

    return new faceapi.FaceMatcher(labeledDescriptors, MATCH_THRESHOLD);
  }, [persons]);

  const stopAlarm = useCallback(() => {
    if (alarmStopTimerRef.current) {
      clearTimeout(alarmStopTimerRef.current);
      alarmStopTimerRef.current = null;
    }

    if (sirenRef.current) {
      sirenRef.current.stop();
    }

    // Reset so a future stranger visit can capture one new snapshot
    strangerSnapshotTakenRef.current = false;
    setAlertBanner('');
  }, []);

  const captureAndSaveAlert = useCallback(
    (video, alertMessage = 'Stranger detected on live camera') => {
      if (strangerSnapshotTakenRef.current) {
        return;
      }

      // Lock immediately so only ONE picture is clicked for this event
      strangerSnapshotTakenRef.current = true;

      const snapshotCanvas = document.createElement('canvas');
      snapshotCanvas.width = video.videoWidth || video.clientWidth;
      snapshotCanvas.height = video.videoHeight || video.clientHeight;

      const ctx = snapshotCanvas.getContext('2d');
      if (!ctx) {
        strangerSnapshotTakenRef.current = false;
        return;
      }

      ctx.drawImage(video, 0, 0, snapshotCanvas.width, snapshotCanvas.height);

      snapshotCanvas.toBlob(
        async (blob) => {
          if (!blob) {
            strangerSnapshotTakenRef.current = false;
            return;
          }
          try {
            await createAlert(blob, alertMessage);
          } catch (err) {
            console.error('Failed to save alert:', err);
            strangerSnapshotTakenRef.current = false;
          }
        },
        'image/jpeg',
        0.85
      );
    },
    []
  );

  const stopCamera = useCallback(() => {
    shouldMonitorRef.current = false;

    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    stopAlarm();

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }

    isDetectingRef.current = false;
    setIsCameraOn(false);
  }, [stopAlarm]);

  const openCameraStream = useCallback(
    async (targetFacingMode) => {
      setCameraError(null);

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: targetFacingMode },
          audio: false,
        });

        streamRef.current = stream;

        // If the OS ends the track (e.g., on screen lock), auto-recover when unlocked
        const [videoTrack] = stream.getVideoTracks();
        if (videoTrack) {
          videoTrack.onended = () => {
            if (shouldMonitorRef.current && document.visibilityState === 'visible') {
              openCameraStream(targetFacingMode);
            }
          };
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        if ('mediaSession' in navigator) {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: 'Live Security Monitoring',
            artist: 'Face Security Camera',
          });
          navigator.mediaSession.playbackState = 'playing';
        }

        setIsCameraOn(true);
      } catch (err) {
        setCameraError(err.message || 'Unable to access webcam');
        stopCamera();
      }
    },
    [stopCamera]
  );

  const startCamera = async () => {
    shouldMonitorRef.current = true;
    if (sirenRef.current) {
      sirenRef.current.unlock();
    }

    await openCameraStream(facingMode);
  };

  const handleSwitchCamera = async () => {
    const nextMode = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextMode);

    if (isCameraOn) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      await openCameraStream(nextMode);
    }
  };

  // Keep canvas overlay aligned when screen size or orientation changes
  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return undefined;

    const syncCanvasSize = () => {
      if (video.clientWidth > 0 && video.clientHeight > 0) {
        faceapi.matchDimensions(canvas, {
          width: video.clientWidth,
          height: video.clientHeight,
        });
      }
    };

    const observer = new ResizeObserver(syncCanvasSize);
    observer.observe(video);
    window.addEventListener('orientationchange', syncCanvasSize);

    return () => {
      observer.disconnect();
      window.removeEventListener('orientationchange', syncCanvasSize);
    };
  }, []);

  // Run face detection every 500ms while camera is active and models are loaded
  useEffect(() => {
    if (!isCameraOn || !modelsReady) {
      return undefined;
    }

    const detectFaces = async () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;

      const width = video?.clientWidth || video?.videoWidth || 0;
      const height = video?.clientHeight || video?.videoHeight || 0;

      if (!video || !canvas || video.readyState < 2 || width === 0 || height === 0 || isDetectingRef.current) {
        return;
      }

      isDetectingRef.current = true;

      try {
        const displaySize = { width, height };

        faceapi.matchDimensions(canvas, displaySize);

        const detections = await faceapi
          .detectAllFaces(video, TINY_DETECTOR_OPTIONS)
          .withFaceLandmarks()
          .withFaceDescriptors();

        const resizedDetections = faceapi.resizeResults(detections, displaySize);

        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);

        let hasStrangerInFrame = false;
        let hasClearStrangerFace = false;

        resizedDetections.forEach((detection) => {
          const box = detection.detection.box;
          const score = detection.detection.score ?? 0;

          let label = 'STRANGER';
          let isKnown = false;

          if (faceMatcher) {
            const bestMatch = faceMatcher.findBestMatch(detection.descriptor);
            if (bestMatch.label !== 'unknown') {
              label = bestMatch.label;
              isKnown = true;
            }
          }

          if (!isKnown) {
            hasStrangerInFrame = true;
            if (
              score >= MIN_CLEAR_FACE_SCORE &&
              box.width >= MIN_CLEAR_FACE_SIZE &&
              box.height >= MIN_CLEAR_FACE_SIZE
            ) {
              hasClearStrangerFace = true;
            }
          }

          const drawBox = new faceapi.draw.DrawBox(box, {
            label,
            boxColor: isKnown ? '#22c55e' : '#ef4444',
          });
          drawBox.draw(canvas);
        });

        if (hasStrangerInFrame) {
          if (alarmStopTimerRef.current) {
            clearTimeout(alarmStopTimerRef.current);
            alarmStopTimerRef.current = null;
          }

          setAlertBanner('WARNING: Stranger detected!');

          if (sirenRef.current && !sirenRef.current.isPlaying() && !isMutedRef.current) {
            sirenRef.current.start();
          }

          if (hasClearStrangerFace) {
            captureAndSaveAlert(video, 'Stranger detected on live camera');
          }
        } else if (!alarmStopTimerRef.current) {
          alarmStopTimerRef.current = setTimeout(() => {
            stopAlarm();
          }, ALARM_STOP_DELAY_MS);
        }
      } catch (err) {
        console.error('Face detection error:', err);
      } finally {
        isDetectingRef.current = false;
      }
    };

    intervalRef.current = setInterval(detectFaces, DETECTION_INTERVAL_MS);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isCameraOn, modelsReady, faceMatcher, captureAndSaveAlert, stopAlarm]);

  // Acquire Screen Wake Lock & auto-resume camera if OS suspended it during screen lock
  useEffect(() => {
    if (!isCameraOn) {
      setWakeLockActive(false);
      return undefined;
    }

    let cancelled = false;

    const requestWakeLock = async () => {
      if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) {
        setWakeLockActive(false);
        return;
      }
      try {
        const sentinel = await navigator.wakeLock.request('screen');
        if (cancelled) {
          await sentinel.release();
          return;
        }
        wakeLockRef.current = sentinel;
        setWakeLockActive(true);
        sentinel.addEventListener('release', () => {
          if (!cancelled) setWakeLockActive(false);
        });
      } catch {
        setWakeLockActive(false);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && shouldMonitorRef.current) {
        requestWakeLock();

        const [track] = streamRef.current?.getVideoTracks() || [];
        if (!track || track.readyState === 'ended') {
          openCameraStream(facingMode);
        } else if (videoRef.current && videoRef.current.paused) {
          videoRef.current.play().catch(() => { });
        }
      }
    };

    requestWakeLock();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => { });
        wakeLockRef.current = null;
      }
      setWakeLockActive(false);
    };
  }, [isCameraOn, facingMode, openCameraStream]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  return (
    <div className="camera-shell">
      {isCameraOn && (
        <div className="status-row" style={{ marginBottom: 0 }}>
          <span className="status-pill status-pill-green">
            <span className="live-dot" /> Monitoring Active
          </span>
          <span className={`status-pill ${wakeLockActive ? 'status-pill-blue' : ''}`}>
            Screen Wake Lock: {wakeLockActive ? 'ON' : 'Unavailable'}
          </span>
        </div>
      )}

      {alertBanner && (
        <div role="alert" className="alert-banner alert-banner-danger">
          {alertBanner}
        </div>
      )}

      {cameraError && (
        <p className="alert-banner alert-banner-error">Camera error: {cameraError}</p>
      )}

      <div className="camera-stage">
        <div className="camera-hud-top">
          <span className="camera-hud-badge">
            {isCameraOn ? <span className="live-dot" /> : null}
            CAM-01 • {isCameraOn ? 'LIVE' : 'STANDBY'}
          </span>

          {isCameraOn && (
            <span className="camera-hud-badge">
              WAKE LOCK: {wakeLockActive ? 'ON' : 'OFF'}
            </span>
          )}
        </div>

        {!isCameraOn && (
          <div className="camera-standby">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M23 7l-7 5 7 5V7z" />
              <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
            </svg>
            <span className="camera-standby-title">Camera Feed Standby</span>
            <span className="camera-standby-sub">
              Click Start Camera below to begin real-time facial recognition and intrusion monitoring.
            </span>
          </div>
        )}

        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className="camera-video"
        />
        <canvas ref={canvasRef} className="camera-canvas" />
      </div>

      {/* Sticky bottom control bar on mobile with safe-area padding */}
      <div className="camera-controls">
        <button
          type="button"
          onClick={isCameraOn ? stopCamera : startCamera}
          disabled={!isCameraOn && !modelsReady}
          className={isCameraOn ? 'btn-red' : 'btn-green'}
        >
          {isCameraOn ? 'Stop Camera' : 'Start Camera'}
        </button>

        <button
          type="button"
          onClick={() => setIsMuted((prev) => !prev)}
          className={isMuted ? 'btn-dark' : 'btn-neutral'}
        >
          {isMuted ? 'Unmute Alarm' : 'Mute Alarm'}
        </button>

        {hasMultipleCameras && (
          <button
            type="button"
            onClick={handleSwitchCamera}
            className="btn-blue"
          >
            Switch Camera
          </button>
        )}
      </div>
    </div>
  );
}
