import { resolveMediaUrl } from '../utils/mediaUrl';

/**
 * Displays a single registered person card with photo (or placeholder avatar),
 * name, role badge, optional Aadhaar/DOB/gender details, date added, and Delete button.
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
          <strong style={{ fontSize: '1.05rem', color: '#111827' }}>{person.name}</strong>
          <span
            style={{
              padding: '0.2rem 0.55rem',
              borderRadius: '9999px',
              fontSize: '0.78rem',
              fontWeight: 600,
              backgroundColor: '#dbeafe',
              color: '#1d4ed8',
            }}
          >
            {person.role || 'Resident'}
          </span>
        </div>

        {person.aadhaarNumber && (
          <span style={{ color: '#374151', fontSize: '0.85rem' }}>
            Aadhaar: {person.aadhaarNumber}
          </span>
        )}

        {(person.dob || person.gender) && (
          <span style={{ color: '#4b5563', fontSize: '0.85rem' }}>
            {[person.dob && `DOB: ${person.dob}`, person.gender].filter(Boolean).join(' • ')}
          </span>
        )}

        <span style={{ color: '#6b7280', fontSize: '0.82rem' }}>
          Added: {new Date(person.createdAt).toLocaleString()}
        </span>

        <button
          type="button"
          onClick={() => onDelete(person._id, person.name)}
          disabled={isDeleting}
          className="btn-red"
          style={{ marginTop: 'auto' }}
        >
          {isDeleting ? 'Deleting...' : 'Delete'}
        </button>
      </div>
    </div>
  );
}
