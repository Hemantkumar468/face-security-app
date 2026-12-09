import { resolveMediaUrl } from '../utils/mediaUrl';

/**
 * Displays a formal authorized personnel card with photo (or avatar),
 * role badge, structured metadata rows, and a Remove action.
 */
export default function PersonCard({ person, onDelete, isDeleting = false }) {
  const initial = person.name ? person.name.trim().charAt(0).toUpperCase() : '?';

  return (
    <div className="card">
      {person.photoPath ? (
        <img
          src={resolveMediaUrl(person.photoPath)}
          alt={person.name}
          className="card-media"
        />
      ) : (
        <div className="card-avatar">{initial}</div>
      )}

      <div className="card-body">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
          <strong style={{ fontSize: '1.05rem', color: '#0f172a' }}>{person.name}</strong>
          <span className="status-pill status-pill-blue">
            {person.role || 'Resident'}
          </span>
        </div>

        <div style={{ marginTop: '0.2rem' }}>
          {person.aadhaarNumber && (
            <div className="meta-row">
              <span className="meta-key">ID Reference</span>
              <span className="meta-val">{person.aadhaarNumber}</span>
            </div>
          )}

          {person.dob && (
            <div className="meta-row">
              <span className="meta-key">Date of Birth</span>
              <span className="meta-val">{person.dob}</span>
            </div>
          )}

          {person.gender && (
            <div className="meta-row">
              <span className="meta-key">Gender</span>
              <span className="meta-val">{person.gender}</span>
            </div>
          )}

          <div className="meta-row">
            <span className="meta-key">Enrolled</span>
            <span className="meta-val">{new Date(person.createdAt).toLocaleDateString()}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onDelete(person._id, person.name)}
          disabled={isDeleting}
          className="btn-red"
          style={{ marginTop: 'auto' }}
        >
          {isDeleting ? 'Removing...' : 'Remove Profile'}
        </button>
      </div>
    </div>
  );
}
