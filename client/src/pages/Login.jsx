import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const DEMO_ADMIN_EMAIL = 'admin@facesecurity.com';
const DEMO_ADMIN_PASSWORD = 'admin123';

/**
 * Mobile-first admin login page: single column, centered, touch-friendly inputs,
 * with default admin credentials displayed below the form.
 */
export default function Login() {
  const { login, isAuthenticated, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!authLoading && isAuthenticated) {
    return <Navigate to="/live" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await login(email, password);
      navigate('/live', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFillDemo = () => {
    setEmail(DEMO_ADMIN_EMAIL);
    setPassword(DEMO_ADMIN_PASSWORD);
    setError('');
  };

  return (
    <div className="login-wrapper">
      <div className="login-card">
        <h1>Admin Login</h1>

        {error && (
          <p role="alert" className="alert-banner alert-banner-error">
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="form-stack">
          <label className="form-field">
            <span>Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              placeholder="admin@facesecurity.com"
            />
          </label>

          <label className="form-field">
            <span>Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              autoComplete="current-password"
              placeholder="••••••••"
            />
          </label>

          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? 'Signing in...' : 'Login'}
          </button>
        </form>

        <div
          style={{
            marginTop: '1.25rem',
            padding: '0.85rem',
            backgroundColor: '#f3f4f6',
            borderRadius: '8px',
            fontSize: '0.9rem',
            color: '#374151',
          }}
        >
          <p style={{ margin: '0 0 0.4rem 0', fontWeight: 600 }}>Admin Credentials</p>
          <p style={{ margin: '0 0 0.25rem 0' }}>
            Email: <code>{DEMO_ADMIN_EMAIL}</code>
          </p>
          <p style={{ margin: '0 0 0.75rem 0' }}>
            Password: <code>{DEMO_ADMIN_PASSWORD}</code>
          </p>
          <button type="button" onClick={handleFillDemo} className="btn-neutral">
            Fill Admin Credentials
          </button>
        </div>
      </div>
    </div>
  );
}
