import { useEffect, useMemo, useState } from 'react';
import AlertCard from '../components/AlertCard';
import { deleteAlert, getAlerts, sendTestNotification } from '../services/alertService';

/**
 * Incident Alerts Log page: summary KPIs, notification channel verification,
 * and responsive grid of captured stranger incidents.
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

  const stats = useMemo(() => {
    const total = alerts.length;
    const sent = alerts.filter((a) => a.notificationStatus === 'sent').length;
    const failed = alerts.filter((a) => a.notificationStatus === 'failed').length;
    const skippedOrPending = total - sent - failed;
    return { total, sent, failed, skippedOrPending };
  }, [alerts]);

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
      setTestResult({ type: 'success', text: data.message || 'Test WhatsApp alert dispatched.' });
    } catch (err) {
      setTestResult({
        type: 'error',
        text: err.response?.data?.message || err.message || 'Failed to dispatch test WhatsApp alert',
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
            Audit captured intrusion events, snapshot evidence, and WhatsApp dispatch status
          </p>
        </div>

        <button
          type="button"
          onClick={handleSendTestWhatsApp}
          disabled={testingWhatsApp}
          className="btn-green"
        >
          {testingWhatsApp ? 'Dispatching...' : 'Verify WhatsApp Channel'}
        </button>
      </div>

      {!loading && (
        <div className="stat-grid">
          <div className="stat-card">
            <span className="stat-label">Total Incidents</span>
            <span className="stat-value">{stats.total}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Dispatched</span>
            <span className="stat-value" style={{ color: '#047857' }}>{stats.sent}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Throttled / Queued</span>
            <span className="stat-value" style={{ color: '#475569' }}>{stats.skippedOrPending}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Delivery Failed</span>
            <span className="stat-value" style={{ color: '#dc2626' }}>{stats.failed}</span>
          </div>
        </div>
      )}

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

      {loading && <p>Loading incident records...</p>}
      {error && <p className="alert-banner alert-banner-error">Error: {error}</p>}

      {!loading && alerts.length === 0 && (
        <div className="section-panel" style={{ textAlign: 'center', padding: '2rem', color: '#475569' }}>
          No intrusion incidents have been recorded.
        </div>
      )}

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
