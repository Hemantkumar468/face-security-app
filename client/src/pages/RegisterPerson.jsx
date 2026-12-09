import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFaceModels } from '../hooks/useFaceModels';
import { createPerson } from '../services/personService';
import { extractAadhaarDetails } from '../utils/aadhaarOcr';
import { captureJpegBase64, captureSingleFaceSample } from '../utils/faceApi';

const MIN_SAMPLES = 3;
const MAX_SAMPLES = 5;

/**
 * Biometric Enrollment Console (/register-person):
 * 2-column formal layout with styled Aadhaar OCR dropzone, identity form,
 * HUD camera viewport, biometric progress bar, and sticky mobile controls.
 */
export default function RegisterPerson() {
  const { ready: modelsReady, error: modelError } = useFaceModels();
  const navigate = useNavigate();

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [name, setName] = useState('');
  const [role, setRole] = useState('Resident');
  const [aadhaarNumber, setAadhaarNumber] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('');

  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrMessage, setOcrMessage] = useState('');
  const [aadhaarFileName, setAadhaarFileName] = useState('');
  const [aadhaarPreview, setAadhaarPreview] = useState('');

  const [samples, setSamples] = useState([]);
  const [photoBase64, setPhotoBase64] = useState('');
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [facingMode, setFacingMode] = useState('user');
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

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

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setIsCameraOn(false);
  }, []);

  const openCameraStream = useCallback(
    async (targetFacingMode) => {
      setError('');
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: targetFacingMode },
          audio: false,
        });
        streamRef.current = stream;

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        setIsCameraOn(true);
      } catch (err) {
        setError(err.message || 'Unable to access webcam');
        stopCamera();
      }
    },
    [stopCamera]
  );

  const startCamera = () => openCameraStream(facingMode);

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

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const handleAadhaarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setOcrMessage('');
    setOcrLoading(true);
    setAadhaarFileName(file.name);
    setAadhaarPreview(URL.createObjectURL(file));

    try {
      const extracted = await extractAadhaarDetails(file);
      const filledFields = [];

      if (extracted.name) {
        setName(extracted.name);
        filledFields.push('Name');
      }
      if (extracted.aadhaarNumber) {
        setAadhaarNumber(extracted.aadhaarNumber);
        filledFields.push('Aadhaar Number');
      }
      if (extracted.dob) {
        setDob(extracted.dob);
        filledFields.push('DOB');
      }
      if (extracted.gender) {
        setGender(extracted.gender);
        filledFields.push('Gender');
      }

      if (filledFields.length > 0) {
        setOcrMessage(
          `OCR auto-filled: ${filledFields.join(', ')}. Please verify the details below.`
        );
      } else {
        setOcrMessage(
          'Could not read clear text from the Aadhaar image. Please enter the details manually.'
        );
      }
    } catch (err) {
      setError(err.message || 'Failed to scan Aadhaar card');
    } finally {
      setOcrLoading(false);
    }
  };

  const handleCaptureSample = async () => {
    setError('');
    setSuccess('');

    if (!modelsReady) {
      setError('Face models are still loading. Please wait a moment.');
      return;
    }

    if (!isCameraOn || !videoRef.current) {
      setError('Camera is off. Click "Start Camera" first to capture face samples.');
      return;
    }

    if (samples.length >= MAX_SAMPLES) {
      setError(`Maximum ${MAX_SAMPLES} samples already captured. Click "Save Person" to save.`);
      return;
    }

    setCapturing(true);

    try {
      const { descriptor, error: sampleError } = await captureSingleFaceSample(videoRef.current);

      if (sampleError) {
        setError(sampleError);
        return;
      }

      if (!photoBase64) {
        const snapshot = captureJpegBase64(videoRef.current);
        if (snapshot) {
          setPhotoBase64(snapshot);
        }
      }

      setSamples((prev) => [...prev, descriptor]);
    } catch (err) {
      setError(err.message || 'Failed to capture face sample');
    } finally {
      setCapturing(false);
    }
  };

  const trimmedName = name.trim();
  const trimmedRole = role.trim();
  const isNameValid = trimmedName.length >= 2 && trimmedName.length <= 50;
  const isRoleValid = trimmedRole.length >= 2 && trimmedRole.length <= 40;
  const hasLivePhoto = Boolean(photoBase64);

  const handleSavePerson = async (e) => {
    e.preventDefault();
    if (saving) return;

    setError('');
    setSuccess('');

    if (!isNameValid) {
      setError('Please enter a valid full name (2-50 characters).');
      return;
    }

    if (!isRoleValid) {
      setError('Please enter a valid role (2-40 characters).');
      return;
    }

    if (!hasLivePhoto) {
      setError('Live photo is required. Start the camera and click "Capture Sample".');
      return;
    }

    if (samples.length < MIN_SAMPLES) {
      setError(`Please capture at least ${MIN_SAMPLES} face samples (currently ${samples.length}/${MIN_SAMPLES}).`);
      return;
    }

    setSaving(true);

    try {
      const payload = {
        name: trimmedName,
        role: trimmedRole,
        aadhaarNumber: aadhaarNumber.trim(),
        dob: dob.trim(),
        gender: gender.trim(),
        descriptors: samples.map((sample) => Array.from(sample)),
        photo: photoBase64,
      };

      await createPerson(payload);
      setSuccess(`"${trimmedName}" enrolled successfully!`);
      stopCamera();
      navigate('/people', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to save person');
    } finally {
      setSaving(false);
    }
  };

  const progressPercent = Math.min(100, Math.round((samples.length / MAX_SAMPLES) * 100));

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-title-group">
          <h1>Enroll Authorized Person</h1>
          <p className="page-subtitle">
            Auto-fill identity via Aadhaar OCR and capture 3 to 5 live biometric samples
          </p>
        </div>

        <div className="status-row" style={{ marginBottom: 0 }}>
          <span className={`status-pill ${modelsReady ? 'status-pill-green' : ''}`}>
            {modelsReady ? <span className="live-dot" /> : null}
            Neural Engine: {modelsReady ? 'Ready' : 'Loading...'}
          </span>
          <span className={`status-pill ${samples.length >= MIN_SAMPLES ? 'status-pill-green' : 'status-pill-blue'}`}>
            Samples: {samples.length} / {MAX_SAMPLES}
          </span>
          <span className={`status-pill ${hasLivePhoto ? 'status-pill-green' : 'status-pill-red'}`}>
            Live Photo: {hasLivePhoto ? 'Captured' : 'Pending'}
          </span>
        </div>
      </div>

      {modelError && (
        <p role="alert" className="alert-banner alert-banner-error">
          Model loading error: {modelError}
        </p>
      )}
      {error && (
        <p role="alert" className="alert-banner alert-banner-error">
          {error}
        </p>
      )}
      {ocrMessage && (
        <p role="status" className="alert-banner alert-banner-success">
          {ocrMessage}
        </p>
      )}
      {success && (
        <p className="alert-banner alert-banner-success">
          {success}
        </p>
      )}

      <form onSubmit={handleSavePerson} className="console-grid">
        {/* Left Column: Document OCR + Identity Details */}
        <div className="form-stack">
          <div className="section-panel">
            <h2 className="panel-heading">Step 1 • Document OCR Scan (Optional)</h2>
            <label className="upload-dropzone">
              <input
                type="file"
                accept="image/*"
                onChange={handleAadhaarUpload}
                disabled={ocrLoading}
              />
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="16" rx="2" />
                <circle cx="9" cy="10" r="2" />
                <path d="M15 8h2" />
                <path d="M15 12h2" />
                <path d="M7 16h10" />
              </svg>
              <strong style={{ fontSize: '0.92rem', color: '#0f172a' }}>
                {ocrLoading
                  ? 'Scanning Aadhaar Card via OCR...'
                  : aadhaarFileName
                    ? `Selected: ${aadhaarFileName}`
                    : 'Upload Aadhaar Card Image'}
              </strong>
              <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                Auto-extracts Full Name, Aadhaar Number, DOB, and Gender
              </span>
            </label>

            {aadhaarPreview && (
              <img
                src={aadhaarPreview}
                alt="Aadhaar preview"
                style={{
                  marginTop: '0.75rem',
                  maxWidth: '200px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  display: 'block',
                }}
              />
            )}
          </div>

          <div className="section-panel">
            <h2 className="panel-heading">Step 2 • Personnel Identity Details</h2>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                gap: '0.85rem',
              }}
            >
              <label className="form-field">
                <span>Full Name * (2-50 chars)</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  minLength={2}
                  maxLength={50}
                  placeholder="e.g. Alice Johnson"
                />
              </label>

              <label className="form-field">
                <span>Role *</span>
                <input
                  type="text"
                  list="person-role-options"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  required
                  minLength={2}
                  maxLength={40}
                  placeholder="e.g. Resident, Employee"
                />
                <datalist id="person-role-options">
                  <option value="Resident" />
                  <option value="Employee" />
                  <option value="Security" />
                  <option value="Visitor" />
                  <option value="Family" />
                  <option value="Staff" />
                </datalist>
              </label>

              <label className="form-field">
                <span>Aadhaar Number (optional)</span>
                <input
                  type="text"
                  value={aadhaarNumber}
                  onChange={(e) => setAadhaarNumber(e.target.value)}
                  maxLength={20}
                  placeholder="1234 5678 9012"
                />
              </label>

              <label className="form-field">
                <span>Date of Birth (optional)</span>
                <input
                  type="text"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  maxLength={20}
                  placeholder="DD/MM/YYYY"
                />
              </label>

              <label className="form-field">
                <span>Gender (optional)</span>
                <input
                  type="text"
                  list="gender-options"
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  maxLength={20}
                  placeholder="Male / Female / Other"
                />
                <datalist id="gender-options">
                  <option value="Male" />
                  <option value="Female" />
                  <option value="Transgender" />
                </datalist>
              </label>
            </div>
          </div>
        </div>

        {/* Right Column: Biometric Capture & Controls */}
        <aside className="console-sidebar">
          <div className="section-panel">
            <h2 className="panel-heading">Step 3 • Biometric Capture</h2>

            <div className="camera-stage" style={{ minHeight: '220px' }}>
              <div className="camera-hud-top">
                <span className="camera-hud-badge">
                  {isCameraOn ? <span className="live-dot" /> : null}
                  BIOMETRIC • {isCameraOn ? 'LIVE' : 'STANDBY'}
                </span>
              </div>

              {!isCameraOn && (
                <div className="camera-standby">
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M23 7l-7 5 7 5V7z" />
                    <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                  </svg>
                  <span className="camera-standby-title">Enrollment Camera Standby</span>
                  <span className="camera-standby-sub">
                    Start camera and capture 3–5 clear face samples.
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
            </div>

            <div style={{ marginTop: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: '0.35rem' }}>
                <span>Biometric Enrollment Progress</span>
                <span>{samples.length} / {MAX_SAMPLES} (min {MIN_SAMPLES})</span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
              </div>
            </div>

            {photoBase64 && (
              <div style={{ marginTop: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <img
                  src={photoBase64}
                  alt="Captured profile"
                  style={{
                    width: '64px',
                    height: '64px',
                    objectFit: 'cover',
                    borderRadius: '10px',
                    border: '2px solid #059669',
                  }}
                />
                <span style={{ fontSize: '0.84rem', color: '#047857', fontWeight: 600 }}>
                  Live Profile Photo Captured
                </span>
              </div>
            )}

            <div className="camera-controls" style={{ marginTop: '0.9rem', width: '100%' }}>
              <button
                type="button"
                onClick={isCameraOn ? stopCamera : startCamera}
                className={isCameraOn ? 'btn-red' : 'btn-primary'}
              >
                {isCameraOn ? 'Stop Camera' : 'Start Camera'}
              </button>

              {hasMultipleCameras && (
                <button
                  type="button"
                  onClick={handleSwitchCamera}
                  className="btn-neutral"
                >
                  Switch Camera
                </button>
              )}

              <button
                type="button"
                onClick={handleCaptureSample}
                disabled={capturing}
                className="btn-blue"
              >
                {capturing ? 'Capturing...' : `Capture Sample (${samples.length}/${MAX_SAMPLES})`}
              </button>

              <button
                type="submit"
                disabled={saving}
                className="btn-green"
              >
                {saving ? 'Enrolling...' : 'Enroll Person'}
              </button>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
