import { useState } from 'react';
import { NavLink } from 'react-router-dom';

/**
 * Enterprise SOC navigation bar with brand icon, active route highlighting,
 * SYSTEM ONLINE badge, and mobile-first hamburger drawer.
 */
export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);
  const linkClass = ({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`;

  return (
    <header className="navbar">
      <div className="navbar-top">
        <span className="navbar-brand">
          <span className="navbar-brand-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <circle cx="12" cy="11" r="2.5" />
            </svg>
          </span>
          <span>SentinelFace Security</span>
        </span>

        <button
          type="button"
          className="navbar-toggle"
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? '✕' : '☰'}
        </button>
      </div>

      <nav className={`navbar-menu ${menuOpen ? 'is-open' : ''}`}>
        <div className="navbar-links">
          <NavLink to="/live" className={linkClass} onClick={closeMenu}>
            Live Monitor
          </NavLink>
          <NavLink to="/people" className={linkClass} onClick={closeMenu}>
            Directory
          </NavLink>
          <NavLink to="/register-person" className={linkClass} onClick={closeMenu}>
            Enroll Person
          </NavLink>
          <NavLink to="/alerts" className={linkClass} onClick={closeMenu}>
            Incident Alerts
          </NavLink>
        </div>

        <span className="navbar-status-badge">
          <span className="live-dot" /> System Online
        </span>
      </nav>
    </header>
  );
}
