import { useState } from 'react';
import { NavLink } from 'react-router-dom';

/**
 * Mobile-first navigation bar with active tab highlighting, hamburger drawer
 * on phones, and horizontal links at 768px+.
 */
export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);
  const linkClass = ({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`;

  return (
    <header className="navbar">
      <div className="navbar-top">
        <span className="navbar-brand">Face Security Camera</span>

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
            Live Camera
          </NavLink>
          <NavLink to="/people" className={linkClass} onClick={closeMenu}>
            People
          </NavLink>
          <NavLink to="/register-person" className={linkClass} onClick={closeMenu}>
            Register Person
          </NavLink>
          <NavLink to="/alerts" className={linkClass} onClick={closeMenu}>
            Alerts
          </NavLink>
        </div>
      </nav>
    </header>
  );
}
