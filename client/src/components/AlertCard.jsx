import { Link } from 'react-router-dom';
import { resolveMediaUrl } from '../utils/mediaUrl';

const STATUS_BADGE_STYLES = {
  sent: { backgroundColor: '#dcfce7', color: '#15803d', label: 'WhatsApp: Sent' },
  failed: { backgroundColor: '#fee2e2', color: '#dc2626', label: 'WhatsApp: Failed' },
  skipped: { backgroundColor: '#f3f4f6', color: '#4b5563', label: 'WhatsApp: Skipped' },
  pending: { backgroundColor: '#fef9c3', color: '#a16207', label: 'WhatsApp: Pending' },
};

/**
 * Displays a single security alert card. Uses snapshotUrl from S3 (or legacy snapshotPath).
 */
export default function AlertCard({ alert, onDelete, isDeleting = false }) {
  const status = alert.notificationStatus || 'pending';
  const badgeStyle = STATUS_BADGE_STYLES[status] || STATUS_BADGE_STYLES.pending;
  const detailPath = `/alerts/${alert._id}`;
  const photoUrl = alert.snapshotUrl || resolveMediaUrl(alert.snapshotPath);

  return (
    <div className="card">
      <Link to={detailPath} style={{ display: 'block', textDecoration: 'none' }}>
        {photoUrl ? (
          <img
            src={photoUrl}
            alt={alert.message || 'Stranger snapshot'}
            className="card-media"
          />
        ) : (
          <div className="card-avatar" style={{ fontSize: '0.95rem', fontWeight: 500 }}>
            No snapshot image
          </div>
        )}
      </Link>

      <div className="card-body">
        <strong style={{ color: '#dc2626', fontSize: '0.95rem' }}>
          {alert.message || 'Stranger detected'}
        </strong>

        <span style={{ color: '#6b7280', fontSize: '0.85rem' }}>
          {new Date(alert.createdAt).toLocaleString()}
        </span>

        <div>
          <span
            style={{
              display: 'inline-block',
              padding: '0.25rem 0.6rem',
              borderRadius: '9999px',
              fontSize: '0.78rem',
              fontWeight: 600,
              backgroundColor: badgeStyle.backgroundColor,
              color: badgeStyle.color,
            }}
          >
            {badgeStyle.label}
          </span>

          {alert.uploadError && (
            <p
              style={{
                margin: '0.4rem 0 0 0',
                color: '#dc2626',
                fontSize: '0.85rem',
                wordBreak: 'break-word',
              }}
            >
              Upload Error: {alert.uploadError}
            </p>
          )}

          {status === 'failed' && alert.notificationError && !alert.uploadError && (
            <p
              style={{
                margin: '0.4rem 0 0 0',
                color: '#dc2626',
                fontSize: '0.85rem',
                wordBreak: 'break-word',
              }}
            >
              {alert.notificationError}
            </p>
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: 'auto' }}>
          <Link to={detailPath} className="btn btn-blue" style={{ flex: 1 }}>
            View Details
          </Link>

          <button
            type="button"
            onClick={() => onDelete(alert._id)}
            disabled={isDeleting}
            className="btn-red"
            style={{ flex: 1 }}
          >
            {isDeleting ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}
