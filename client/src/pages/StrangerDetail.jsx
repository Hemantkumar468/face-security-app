import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { deleteAlert, getAlertById } from '../services/alertService';
import { resolveMediaUrl } from '../utils/mediaUrl';

const STATUS_BADGE_STYLES = {
  sent: { backgroundColor: '#dcfce7', color: '#15803d', label: 'WhatsApp: Sent' },
  failed: { backgroundColor: '#fee2e2', color: '#dc2626', label: 'WhatsApp: Failed' },
  skipped: { backgroundColor: '#f3f4f6', color: '#4b5563', label: 'WhatsApp: Skipped' },
  pending: { backgroundColor: '#fef9c3', color: '#a16207', label: 'WhatsApp: Pending' },
};

/**
 * StrangerDetail page (/alerts/:id): displays the full-size photo clicked
 * when the stranger was detected, exact detection timestamp, and alert details.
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
          setError(err.response?.data?.message || err.message || 'Failed to load stranger details');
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
    if (!window.confirm('Delete this stranger alert and its captured photo?')) {
      return;
    }

    setDeleting(true);
    try {
      await deleteAlert(id);
      navigate('/alerts', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to delete alert');
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="page-container">
        <p>Loading stranger details...</p>
      </div>
    );
  }

  if (error || !alert) {
    return (
      <div className="page-container">
        <p className="alert-banner alert-banner-error">{error || 'Stranger alert not found'}</p>
        <Link to="/alerts" className="btn btn-neutral">
          ← Back to Alerts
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
        <h1>Stranger Detection Detail</h1>
        <Link to="/alerts" className="btn btn-neutral">
          ← Back to Alerts
        </Link>
      </div>

      <div className="card" style={{ maxWidth: '760px' }}>
        {photoUrl ? (
          <img
            src={photoUrl}
            alt={alert.message || 'Captured stranger'}
            style={{
              width: '100%',
              maxHeight: '480px',
              objectFit: 'contain',
              backgroundColor: '#111827',
              display: 'block',
            }}
          />
        ) : (
          <div
            style={{
              width: '100%',
              height: '220px',
              backgroundColor: '#0f172a',
              color: '#cbd5e1',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '0.95rem',
              padding: '1rem',
              textAlign: 'center',
            }}
          >
            No snapshot image available for this alert.
          </div>
        )}

        <div className="card-body">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
            <strong style={{ color: '#dc2626', fontSize: '1.15rem' }}>
              {alert.message || 'Stranger detected'}
            </strong>
            <span
              style={{
                padding: '0.25rem 0.65rem',
                borderRadius: '9999px',
                fontSize: '0.8rem',
                fontWeight: 600,
                backgroundColor: badgeStyle.backgroundColor,
                color: badgeStyle.color,
              }}
            >
              {badgeStyle.label}
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', color: '#374151', fontSize: '0.95rem' }}>
            <span>
              <strong>Detected At (Local):</strong> {detectedAt.toLocaleString()}
            </span>
            <span>
              <strong>Detected At (IST):</strong>{' '}
              {detectedAt.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
            </span>
            <span>
              <strong>Alert Type:</strong> {alert.type || 'stranger'}
            </span>
            <span>
              <strong>Record ID:</strong> <code>{alert._id}</code>
            </span>
          </div>

          {alert.uploadError && (
            <p className="alert-banner alert-banner-error" style={{ marginTop: '0.5rem', marginBottom: 0 }}>
              S3 Upload Error: {alert.uploadError}
            </p>
          )}

          {status === 'failed' && alert.notificationError && !alert.uploadError && (
            <p className="alert-banner alert-banner-error" style={{ marginTop: '0.5rem', marginBottom: 0 }}>
              WhatsApp Error: {alert.notificationError}
            </p>
          )}

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '0.75rem' }}>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="btn-red"
            >
              {deleting ? 'Deleting...' : 'Delete Alert'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
