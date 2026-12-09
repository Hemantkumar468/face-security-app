import { Link } from 'react-router-dom';
import { resolveMediaUrl } from '../utils/mediaUrl';

const STATUS_BADGE_STYLES = {
  sent: { backgroundColor: '#ecfdf5', color: '#047857', label: 'WhatsApp: Dispatched' },
  failed: { backgroundColor: '#fef2f2', color: '#b91c1c', label: 'WhatsApp: Failed' },
  skipped: { backgroundColor: '#f1f5f9', color: '#475569', label: 'WhatsApp: Throttled' },
  pending: { backgroundColor: '#fffbeb', color: '#92400e', label: 'WhatsApp: Queued' },
};

/**
 * Displays a formal security incident card with snapshot evidence,
 * timestamp, delivery status, and Inspect / Remove actions.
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
          <div className="card-avatar" style={{ fontSize: '0.92rem', fontWeight: 500 }}>
            No snapshot available
          </div>
        )}
      </Link>

      <div className="card-body">
        <span
          style={{
            fontSize: '0.7rem',
            fontWeight: 700,
            letterSpacing: '0.06em',
            textTransform: 'uppercase',
            color: '#dc2626',
          }}
        >
          Unidentified Subject
        </span>

        <strong style={{ color: '#0f172a', fontSize: '0.98rem' }}>
          {alert.message || 'Stranger detected by security camera'}
        </strong>

        <div className="meta-row">
          <span className="meta-key">Recorded</span>
          <span className="meta-val">{new Date(alert.createdAt).toLocaleString()}</span>
        </div>

        <div style={{ marginTop: '0.25rem' }}>
          <span
            style={{
              display: 'inline-block',
              padding: '0.25rem 0.65rem',
              borderRadius: '9999px',
              fontSize: '0.76rem',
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
                color: '#b91c1c',
                fontSize: '0.82rem',
                wordBreak: 'break-word',
              }}
            >
              Upload Error: {alert.uploadError}
            </p>
          )}

          {(alert.whatsappError || (status === 'failed' && alert.notificationError)) && !alert.uploadError && (
            <p
              style={{
                margin: '0.4rem 0 0 0',
                color: status === 'failed' ? '#b91c1c' : '#92400e',
                fontSize: '0.82rem',
                wordBreak: 'break-word',
              }}
            >
              {alert.whatsappError || alert.notificationError}
            </p>
          )}
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: 'auto', paddingTop: '0.35rem' }}>
          <Link to={detailPath} className="btn btn-blue" style={{ flex: 1 }}>
            Inspect Record
          </Link>

          <button
            type="button"
            onClick={() => onDelete(alert._id)}
            disabled={isDeleting}
            className="btn-red"
            style={{ flex: 1 }}
          >
            {isDeleting ? 'Removing...' : 'Remove'}
          </button>
        </div>
      </div>
    </div>
  );
}
