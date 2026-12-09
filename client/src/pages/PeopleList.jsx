import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PersonCard from '../components/PersonCard';
import { deletePerson, getPersons } from '../services/personService';

/**
 * PeopleList page: responsive grid (1 col mobile, 2 on 640px+, 3 on 1024px+).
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

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete "${name}" from registered people?`)) {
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

      {loading && <p>Loading registered people...</p>}
      {error && <p className="alert-banner alert-banner-error">Error: {error}</p>}

      {!loading && persons.length === 0 && (
        <div
          style={{
            marginTop: '1rem',
            padding: '1.5rem',
            border: '1px dashed #d1d5db',
            borderRadius: '10px',
            textAlign: 'center',
            color: '#4b5563',
          }}
        >
          <p style={{ marginTop: 0 }}>No known people registered yet.</p>
          <Link to="/register-person" style={{ color: '#2563eb', fontWeight: 600 }}>
            Register your first person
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
