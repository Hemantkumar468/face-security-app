import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useFaceModels } from '../hooks/useFaceModels';
import { createPerson } from '../services/personService';
import { extractAadhaarDetails } from '../utils/aadhaarOcr';
import { captureJpegBase64, captureSingleFaceSample } from '../utils/faceApi';

const MIN_SAMPLES = 3;
const MAX_SAMPLES = 5;

/**
 * Mobile-first RegisterPerson page with:
 * - Aadhaar Card OCR upload to auto-fill person details
 * - Full person details (Name, Role, Aadhaar Number, DOB, Gender)
 * - Dedicated "Click Live Photo" button (live image required)
 * - 3 to 5 live face descriptor samples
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

  // Run Tesseract OCR when an Aadhaar card image is uploaded
  const handleAadhaarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError('');
    setOcrMessage('');
    setOcrLoading(true);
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

  // Dedicated live photo click handler (required before saving)
  const handleClickLivePhoto = async () => {
    setError('');
    if (!isCameraOn || !videoRef.current) {
      setError('Camera is off. Click "Start Camera" first, then click "Click Live Photo".');
      return;
    }

    const snapshot = captureJpegBase64(videoRef.current);
    if (!snapshot) {
      setError('Camera frame not ready yet. Please wait a second and try again.');
      return;
    }

    setPhotoBase64(snapshot);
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

      // Auto-capture live profile photo on first sample if user hasn't clicked "Click Live Photo" yet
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
      setError('Live photo is required. Start the camera and click "Click Live Photo".');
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
      setSuccess(`"${trimmedName}" registered successfully!`);
      stopCamera();
      navigate('/people', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to save person');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h1>Register Known Person</h1>
      </div>

      <div className="status-row">
        <span className={`status-pill ${modelsReady ? 'status-pill-green' : ''}`}>
          Models: {modelsReady ? 'Ready' : 'Loading...'}
        </span>
        <span className={`status-pill ${samples.length >= MIN_SAMPLES ? 'status-pill-green' : 'status-pill-blue'}`}>
          Samples: {samples.length} / {MAX_SAMPLES} (min {MIN_SAMPLES})
        </span>
        <span className={`status-pill ${hasLivePhoto ? 'status-pill-green' : 'status-pill-red'}`}>
          Live Photo: {hasLivePhoto ? 'Captured' : 'Required'}
        </span>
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

      <form onSubmit={handleSavePerson} className="form-stack">
        {/* Aadhaar Card OCR Upload */}
        <div className="section-panel" style={{ maxWidth: '720px' }}>
          <label className="form-field">
            <span style={{ fontWeight: 600 }}>Upload Aadhaar Card (Auto-fill via OCR)</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleAadhaarUpload}
              disabled={ocrLoading}
              style={{ padding: '0.45rem' }}
            />
          </label>
          {ocrLoading && (
            <p style={{ margin: '0.5rem 0 0 0', color: '#2563eb', fontWeight: 500 }}>
              Scanning Aadhaar card with OCR...
            </p>
          )}
          {aadhaarPreview && (
            <img
              src={aadhaarPreview}
              alt="Aadhaar preview"
              style={{
                marginTop: '0.65rem',
                maxWidth: '220px',
                borderRadius: '6px',
                border: '1px solid #d1d5db',
                display: 'block',
              }}
            />
          )}
        </div>

        {/* Person Details */}
        <div
          className="section-panel"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '0.85rem',
            maxWidth: '720px',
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
              placeholder="e.g. Resident, Employee, Visitor"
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

        {/* Live Camera Feed + Live Photo Preview */}
        <div
          style={{
            display: 'flex',
            gap: '1rem',
            flexWrap: 'wrap',
            alignItems: 'flex-start',
          }}
        >
          <div className="camera-stage" style={{ maxWidth: '520px' }}>
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="camera-video"
            />
          </div>

          {photoBase64 && (
            <div>
              <p style={{ margin: '0 0 0.4rem 0', fontSize: '0.9rem', color: '#15803d', fontWeight: 600 }}>
                Live Photo Captured ✓
              </p>
              <img
                src={photoBase64}
                alt="Live captured preview"
                style={{
                  width: '160px',
                  borderRadius: '8px',
                  border: '2px solid #16a34a',
                  display: 'block',
                }}
              />
            </div>
          )}
        </div>

        {/* Sticky bottom bar on mobile with safe-area padding */}
        <div className="camera-controls">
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
            onClick={handleClickLivePhoto}
            className="btn-dark"
          >
            {photoBase64 ? 'Retake Live Photo' : 'Click Live Photo'}
          </button>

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
            {saving ? 'Saving...' : 'Save Person'}
          </button>
        </div>
      </form>
    </div>
  );
}
