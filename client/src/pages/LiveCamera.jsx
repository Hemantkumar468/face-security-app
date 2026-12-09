import { useEffect, useState } from 'react';
import CameraView from '../components/CameraView';
import { useFaceModels } from '../hooks/useFaceModels';
import { getPersons } from '../services/personService';

/**
 * Live Surveillance Console page: pairs the CameraView HUD with a formal
 * System Telemetry sidebar on desktop (stacks cleanly on mobile).
 */
export default function LiveCamera() {
  const { ready: modelsReady, error: modelError } = useFaceModels();
  const [persons, setPersons] = useState([]);
  const [loadingPersons, setLoadingPersons] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const loadPersons = async () => {
      try {
        const data = await getPersons();
        if (isMounted) {
          setPersons(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (isMounted) {
          setFetchError(err.response?.data?.message || err.message || 'Failed to load registered persons');
        }
      } finally {
        if (isMounted) {
          setLoadingPersons(false);
        }
      }
    };

    loadPersons();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-title-group">
          <h1>Live Surveillance Console</h1>
          <p className="page-subtitle">
            Real-time facial recognition, automated siren response, and cloud incident capture
          </p>
        </div>

        <div className="status-row" style={{ marginBottom: 0 }}>
          <span className={`status-pill ${modelsReady ? 'status-pill-green' : ''}`}>
            {modelsReady ? <span className="live-dot" /> : null}
            Neural Engine: {modelsReady ? 'Ready' : 'Loading...'}
          </span>
          <span className="status-pill status-pill-blue">
            Enrolled Profiles: {loadingPersons ? '...' : persons.length}
          </span>
        </div>
      </div>

      {modelError && (
        <p className="alert-banner alert-banner-error">Model loading error: {modelError}</p>
      )}

      {fetchError && (
        <p className="alert-banner alert-banner-error">Error loading persons: {fetchError}</p>
      )}

      <div className="console-grid">
        <CameraView persons={persons} modelsReady={modelsReady} />

        <aside className="console-sidebar">
          <div className="section-panel">
            <h2 className="panel-heading">System Telemetry</h2>
            <div className="telemetry-list">
              <div className="telemetry-row">
                <span className="telemetry-label">Detection Engine</span>
                <span className="telemetry-value">TinyFaceDetector</span>
              </div>
              <div className="telemetry-row">
                <span className="telemetry-label">Neural Models</span>
                <span className="telemetry-value" style={{ color: modelsReady ? '#047857' : '#64748b' }}>
                  {modelsReady ? 'Loaded' : 'Initializing'}
                </span>
              </div>
              <div className="telemetry-row">
                <span className="telemetry-label">Enrolled Identities</span>
                <span className="telemetry-value">{loadingPersons ? '...' : persons.length}</span>
              </div>
              <div className="telemetry-row">
                <span className="telemetry-label">Match Threshold</span>
                <span className="telemetry-value">0.50</span>
              </div>
              <div className="telemetry-row">
                <span className="telemetry-label">Scan Interval</span>
                <span className="telemetry-value">500 ms</span>
              </div>
              <div className="telemetry-row">
                <span className="telemetry-label">Alert Policy</span>
                <span className="telemetry-value">1 Clear Snapshot / Visit</span>
              </div>
            </div>
          </div>

          <div className="alert-banner alert-banner-warning" style={{ marginBottom: 0 }}>
            <strong>Operational Notice:</strong> Keep this browser tab open while monitoring. Screen Wake Lock prevents automatic sleep; if you manually lock your phone, mobile browsers pause camera hardware and auto-resume upon unlock.
          </div>
        </aside>
      </div>
    </div>
  );
}
