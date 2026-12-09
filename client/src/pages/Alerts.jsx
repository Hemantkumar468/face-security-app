import { useEffect, useState } from 'react';
import AlertCard from '../components/AlertCard';
import { deleteAlert, getAlerts, sendTestNotification } from '../services/alertService';

/**
 * Alerts page: responsive grid of stranger alerts + "Send Test WhatsApp" button.
 */
export default function Alerts() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const [testingWhatsApp, setTestingWhatsApp] = useState(false);
  const [testResult, setTestResult] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const loadAlerts = async () => {
      try {
        const data = await getAlerts(50);
        if (isMounted) {
          setAlerts(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (isMounted) {
          setError(err.response?.data?.message || err.message || 'Failed to load alerts');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadAlerts();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleDelete = async (id) => {
    setDeletingId(id);
    setError(null);

    try {
      await deleteAlert(id);
      setAlerts((prev) => prev.filter((alert) => alert._id !== id));
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to delete alert');
    } finally {
      setDeletingId(null);
    }
  };

  const handleSendTestWhatsApp = async () => {
    setTestingWhatsApp(true);
    setTestResult(null);

    try {
      const data = await sendTestNotification();
      setTestResult({ type: 'success', text: data.message || 'Test WhatsApp alert sent!' });
    } catch (err) {
      setTestResult({
        type: 'error',
        text: err.response?.data?.message || err.message || 'Failed to send test WhatsApp',
      });
    } finally {
      setTestingWhatsApp(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-title-group">
          <h1>Incident Alerts Log</h1>
          <p className="page-subtitle">
            Review captured stranger snapshots and WhatsApp notification delivery status
          </p>
        </div>

        <button
          type="button"
          onClick={handleSendTestWhatsApp}
          disabled={testingWhatsApp}
          className="btn-green"
        >
          {testingWhatsApp ? 'Sending...' : 'Send Test WhatsApp'}
        </button>
      </div>

      {testResult && (
        <p
          role="status"
          className={`alert-banner ${
            testResult.type === 'success' ? 'alert-banner-success' : 'alert-banner-error'
          }`}
        >
          {testResult.text}
        </p>
      )}

      {loading && <p>Loading alerts...</p>}
      {error && <p className="alert-banner alert-banner-error">Error: {error}</p>}
      {!loading && alerts.length === 0 && <p>No stranger alerts recorded yet.</p>}

      <div className="card-grid">
        {alerts.map((alert) => (
          <AlertCard
            key={alert._id}
            alert={alert}
            onDelete={handleDelete}
            isDeleting={deletingId === alert._id}
          />
        ))}
      </div>
    </div>
  );
}
