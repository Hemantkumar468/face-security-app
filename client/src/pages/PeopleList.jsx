import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PersonCard from '../components/PersonCard';
import { deletePerson, getPersons } from '../services/personService';

/**
 * Authorized Personnel Directory page: summary metrics, formal empty state,
 * and responsive grid of enrolled PersonCard profiles.
 */
export default function PeopleList() {
  const [persons, setPersons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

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
          setError(err.response?.data?.message || err.message || 'Failed to load registered people');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadPersons();

    return () => {
      isMounted = false;
    };
  }, []);

  const stats = useMemo(() => {
    const totalProfiles = persons.length;
    const totalSamples = persons.reduce(
      (sum, p) => sum + (Array.isArray(p.descriptors) ? p.descriptors.length : 0),
      0
    );
    const uniqueRoles = new Set(persons.map((p) => (p.role || 'Resident').trim())).size;
    return { totalProfiles, totalSamples, uniqueRoles };
  }, [persons]);

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Permanently remove "${name}" from the authorized directory?`)) {
      return;
    }

    setDeletingId(id);
    setError(null);

    try {
      await deletePerson(id);
      setPersons((prev) => prev.filter((person) => person._id !== id));
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to delete person');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <div className="page-title-group">
          <h1>Authorized Personnel Directory</h1>
          <p className="page-subtitle">
            Manage enrolled individuals and their biometric face descriptors
          </p>
        </div>
        <Link to="/register-person" className="btn btn-primary">
          + Enroll Person
        </Link>
      </div>

      {!loading && (
        <div className="stat-grid">
          <div className="stat-card">
            <span className="stat-label">Enrolled Personnel</span>
            <span className="stat-value">{stats.totalProfiles}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Biometric Samples</span>
            <span className="stat-value" style={{ color: '#2563eb' }}>{stats.totalSamples}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Active Roles</span>
            <span className="stat-value" style={{ color: '#047857' }}>{stats.uniqueRoles}</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Match Threshold</span>
            <span className="stat-value">0.50</span>
          </div>
        </div>
      )}

      {loading && <p>Loading authorized personnel records...</p>}
      {error && <p className="alert-banner alert-banner-error">Error: {error}</p>}

      {!loading && persons.length === 0 && (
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
              backgroundColor: '#eff6ff',
              color: '#2563eb',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            aria-hidden="true"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <line x1="19" y1="8" x2="19" y2="14" />
              <line x1="22" y1="11" x2="16" y2="11" />
            </svg>
          </div>
          <strong style={{ fontSize: '1.05rem', color: '#0f172a' }}>
            No Authorized Personnel Enrolled
          </strong>
          <p style={{ margin: 0, maxWidth: '420px', fontSize: '0.9rem', color: '#64748b' }}>
            Enroll authorized individuals with 3 to 5 biometric samples so the live surveillance console can recognize them automatically.
          </p>
          <Link to="/register-person" className="btn btn-blue" style={{ marginTop: '0.5rem' }}>
            + Enroll First Person
          </Link>
        </div>
      )}

      <div className="card-grid">
        {persons.map((person) => (
          <PersonCard
            key={person._id}
            person={person}
            onDelete={handleDelete}
            isDeleting={deletingId === person._id}
          />
        ))}
      </div>
    </div>
  );
}
