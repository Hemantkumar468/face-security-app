import { useEffect, useState } from 'react';
import CameraView from '../components/CameraView';
import { useFaceModels } from '../hooks/useFaceModels';
import { getPersons } from '../services/personService';

/**
 * Live Camera page: loads face-api.js models, fetches registered persons,
 * and renders CameraView for real-time face recognition.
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
        <h1>Live Security Camera</h1>
      </div>

      <div className="status-row">
        <span className={`status-pill ${modelsReady ? 'status-pill-green' : ''}`}>
          Models: {modelsReady ? 'Ready' : 'Loading...'}
        </span>
        <span className="status-pill status-pill-blue">
          Registered People: {loadingPersons ? 'Loading...' : persons.length}
        </span>
      </div>

      <p className="alert-banner alert-banner-warning">
        Note: Keep this browser tab open while monitoring. Screen Wake Lock prevents automatic sleep; if you manually press your phone&apos;s lock button, mobile browsers pause camera hardware for privacy and will auto-resume as soon as you unlock.
      </p>

      {modelError && (
        <p className="alert-banner alert-banner-error">Model loading error: {modelError}</p>
      )}

      {fetchError && (
        <p className="alert-banner alert-banner-error">Error loading persons: {fetchError}</p>
      )}

      <CameraView persons={persons} modelsReady={modelsReady} />
    </div>
  );
}
