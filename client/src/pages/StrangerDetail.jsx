import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { deleteAlert, getAlertById } from '../services/alertService';
import { resolveMediaUrl } from '../utils/mediaUrl';

const STATUS_BADGE_STYLES = {
  sent: { backgroundColor: '#ecfdf5', color: '#047857', label: 'WhatsApp: Dispatched' },
  failed: { backgroundColor: '#fef2f2', color: '#b91c1c', label: 'WhatsApp: Failed' },
  skipped: { backgroundColor: '#f1f5f9', color: '#475569', label: 'WhatsApp: Throttled' },
  pending: { backgroundColor: '#fffbeb', color: '#92400e', label: 'WhatsApp: Queued' },
};

/**
 * Incident Detail page (/alerts/:id): displays the captured snapshot evidence
 * alongside structured audit metadata in a formal 2-column layout.
 */
export default function StrangerDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const loadAlert = async () => {
      try {
        const data = await getAlertById(id);
        if (isMounted) {
          setAlert(data);
        }
      } catch (err) {
        if (isMounted) {
          setError(err.response?.data?.message || err.message || 'Failed to load incident details');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadAlert();

    return () => {
      isMounted = false;
    };
  }, [id]);

  const handleDelete = async () => {
    if (!window.confirm('Permanently delete this incident record and its captured photo?')) {
      return;
    }

    setDeleting(true);
    try {
      await deleteAlert(id);
      navigate('/alerts', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to delete incident');
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="page-container">
        <p>Loading incident record...</p>
      </div>
    );
  }

  if (error || !alert) {
    return (
      <div className="page-container">
        <p className="alert-banner alert-banner-error">{error || 'Incident record not found'}</p>
        <Link to="/alerts" className="btn btn-neutral">
          ← Back to Incident Log
        </Link>
      </div>
    );
  }

  const status = alert.notificationStatus || 'pending';
  const badgeStyle = STATUS_BADGE_STYLES[status] || STATUS_BADGE_STYLES.pending;
  const photoUrl = alert.snapshotUrl || resolveMediaUrl(alert.snapshotPath);
  const detectedAt = new Date(alert.createdAt);

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-title-group">
          <h1>Incident Evidence Record</h1>
          <p className="page-subtitle">
            Full-resolution snapshot and forensic timestamp details
          </p>
        </div>
        <Link to="/alerts" className="btn btn-neutral">
          ← Back to Incident Log
        </Link>
      </div>

      <div className="console-grid">
        <div className="card">
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={alert.message || 'Captured stranger'}
              style={{
                width: '100%',
                maxHeight: '520px',
                objectFit: 'contain',
                backgroundColor: '#050811',
                display: 'block',
              }}
            />
          ) : (
            <div
              style={{
                width: '100%',
                height: '260px',
                backgroundColor: '#050811',
                color: '#cbd5e1',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.95rem',
                padding: '1rem',
                textAlign: 'center',
              }}
            >
              No snapshot image available for this incident.
            </div>
          )}
        </div>

        <aside className="console-sidebar">
          <div className="section-panel">
            <h2 className="panel-heading">Incident Audit Metadata</h2>
            <div className="telemetry-list">
              <div className="telemetry-row">
                <span className="telemetry-label">Classification</span>
                <span className="telemetry-value" style={{ color: '#dc2626' }}>
                  {alert.type || 'stranger'}
                </span>
              </div>
              <div className="telemetry-row">
                <span className="telemetry-label">Captured (Local)</span>
                <span className="telemetry-value">{detectedAt.toLocaleString()}</span>
              </div>
              <div className="telemetry-row">
                <span className="telemetry-label">Captured (IST)</span>
                <span className="telemetry-value">
                  {detectedAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                </span>
              </div>
              <div className="telemetry-row">
                <span className="telemetry-label">Dispatch Status</span>
                <span
                  style={{
                    padding: '0.2rem 0.55rem',
                    borderRadius: '9999px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    backgroundColor: badgeStyle.backgroundColor,
                    color: badgeStyle.color,
                  }}
                >
                  {badgeStyle.label}
                </span>
              </div>
              <div className="telemetry-row">
                <span className="telemetry-label">Record ID</span>
                <code style={{ fontSize: '0.78rem', color: '#334155' }}>{alert._id}</code>
              </div>
            </div>

            {alert.uploadError && (
              <p className="alert-banner alert-banner-error" style={{ marginTop: '0.85rem', marginBottom: 0 }}>
                Upload Error: {alert.uploadError}
              </p>
            )}

            {(alert.whatsappError || (status === 'failed' && alert.notificationError)) && !alert.uploadError && (
              <p
                className={`alert-banner ${status === 'failed' ? 'alert-banner-error' : 'alert-banner-warning'}`}
                style={{ marginTop: '0.85rem', marginBottom: 0 }}
              >
                WhatsApp: {alert.whatsappError || alert.notificationError}
              </p>
            )}

            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="btn-red"
              style={{ width: '100%', marginTop: '1rem' }}
            >
              {deleting ? 'Removing...' : 'Permanently Delete Incident'}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
