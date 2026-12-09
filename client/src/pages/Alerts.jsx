import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AlertCard from '../components/AlertCard';
import { deleteAlert, getAlerts, sendTestNotification } from '../services/alertService';

const FILTERS = [
  { key: 'all', label: 'All Incidents' },
  { key: 'sent', label: 'Dispatched' },
  { key: 'pending_skipped', label: 'Throttled / Queued' },
  { key: 'failed', label: 'Failed' },
];

/**
 * Incident Alerts Log page: summary KPIs, status filter tabs, notification
 * channel verification, formal empty state, and responsive incident grid.
 */
export default function Alerts() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [activeFilter, setActiveFilter] = useState('all');

  const [testingWhatsApp, setTestingWhatsApp] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getAlerts(50);
      setAlerts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load alerts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const stats = useMemo(() => {
    const total = alerts.length;
    const sent = alerts.filter((a) => a.notificationStatus === 'sent').length;
    const failed = alerts.filter((a) => a.notificationStatus === 'failed').length;
    const skippedOrPending = total - sent - failed;
    return { total, sent, failed, skippedOrPending };
  }, [alerts]);

  const filteredAlerts = useMemo(() => {
    if (activeFilter === 'all') return alerts;
    if (activeFilter === 'sent') return alerts.filter((a) => a.notificationStatus === 'sent');
    if (activeFilter === 'failed') return alerts.filter((a) => a.notificationStatus === 'failed');
    return alerts.filter(
      (a) => a.notificationStatus === 'skipped' || a.notificationStatus === 'pending' || !a.notificationStatus
    );
  }, [alerts, activeFilter]);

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

        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={loadAlerts}
            disabled={loading}
            className="btn-neutral"
          >
            {loading ? 'Refreshing...' : 'Refresh Log'}
          </button>
          <button
            type="button"
            onClick={handleSendTestWhatsApp}
            disabled={testingWhatsApp}
            className="btn-green"
          >
            {testingWhatsApp ? 'Dispatching...' : 'Verify WhatsApp Channel'}
          </button>
        </div>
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

      {!loading && alerts.length > 0 && (
        <div className="status-row" style={{ marginBottom: '0.5rem' }}>
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setActiveFilter(f.key)}
              className={activeFilter === f.key ? 'btn-primary' : 'btn-neutral'}
              style={{ minHeight: '38px', padding: '0.4rem 0.9rem', fontSize: '0.84rem' }}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {!loading && alerts.length === 0 && (
        <div
          className="section-panel"
          style={{
            padding: '2.5rem 1.5rem',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '0.65rem',
          }}
        >
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: '12px',
              backgroundColor: '#ecfdf5',
              color: '#059669',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            aria-hidden="true"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <polyline points="9 12 11 14 15 10" />
            </svg>
          </div>
          <strong style={{ fontSize: '1.05rem', color: '#0f172a' }}>
            All Clear — No Intrusion Incidents Recorded
          </strong>
          <p style={{ margin: 0, maxWidth: '440px', fontSize: '0.9rem', color: '#64748b' }}>
            Captured stranger snapshots and WhatsApp delivery logs will appear here automatically when detected by the Live Monitor.
          </p>
          <Link to="/live" className="btn btn-blue" style={{ marginTop: '0.5rem' }}>
            Open Live Monitor
          </Link>
        </div>
      )}

      {!loading && alerts.length > 0 && filteredAlerts.length === 0 && (
        <div className="section-panel" style={{ textAlign: 'center', padding: '1.75rem', color: '#64748b' }}>
          No incident records match the selected filter.
        </div>
      )}

      <div className="card-grid">
        {filteredAlerts.map((alert) => (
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
