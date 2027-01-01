import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import Logo from './Logo.jsx';

const DISCLAIMER =
  'SCAM SHIELD AI provides risk guidance based on AI analysis and known scam patterns. No detector is perfect — we never guarantee 100% scam detection accuracy.';

export default function Layout() {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  async function handleLogout() {
    await logout();
    navigate('/');
  }

  const navClass = ({ isActive }) => `nav-link${isActive ? ' active' : ''}`;
  const initial = (user?.name || user?.email || '?').trim().charAt(0).toUpperCase();

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="brand" aria-label="SCAM SHIELD AI home">
            <span className="brand-mark">
              <Logo />
            </span>
            <span>
              SCAM SHIELD <em>AI</em>
            </span>
          </Link>

          <nav className="nav-links" aria-label="Main navigation">
            <NavLink to="/" end className={navClass}>
              Home
            </NavLink>
            <NavLink to="/scan" className={navClass}>
              Scan a message
            </NavLink>
            <NavLink to="/pricing" className={navClass}>
              Pricing
            </NavLink>
            {user && (
              <>
                <NavLink to="/dashboard" className={navClass}>
                  Dashboard
                </NavLink>
                <NavLink to="/history" className={navClass}>
                  History
                </NavLink>
              </>
            )}
          </nav>

          <div className="header-actions">
            {user ? (
              <>
                <span className="user-chip hide-mobile" title={user.email}>
                  <span className="avatar">{initial}</span>
                  <span className="chip-name">{user.name || user.email}</span>
                  <span className="plan-tag">{user.plan}</span>
                </span>
                <button type="button" className="btn btn-ghost btn-sm hide-mobile" onClick={handleLogout}>
                  Sign out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm hide-mobile">
                  Sign in
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm hide-mobile">
                  Get started free
                </Link>
              </>
            )}
            <button
              type="button"
              className="menu-toggle"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>

        <div className={`mobile-menu${menuOpen ? ' open' : ''}`}>
          <NavLink to="/" end className={navClass}>
            Home
          </NavLink>
          <NavLink to="/scan" className={navClass}>
            Scan a message
          </NavLink>
          <NavLink to="/pricing" className={navClass}>
            Pricing
          </NavLink>
          {user ? (
            <>
              <NavLink to="/dashboard" className={navClass}>
                Dashboard
              </NavLink>
              <NavLink to="/history" className={navClass}>
                History
              </NavLink>
              <div className="mobile-actions">
                <span className="user-chip" title={user.email}>
                  <span className="avatar">{initial}</span>
                  <span className="chip-name">{user.name || user.email}</span>
                  <span className="plan-tag">{user.plan}</span>
                </span>
                <button type="button" className="btn btn-ghost btn-block" onClick={handleLogout}>
                  Sign out
                </button>
              </div>
            </>
          ) : (
            <div className="mobile-actions">
              <Link to="/login" className="btn btn-ghost btn-block">
                Sign in
              </Link>
              <Link to="/register" className="btn btn-primary btn-block">
                Get started free
              </Link>
            </div>
          )}
        </div>
      </header>

      <main className="main">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div className="footer-brand">
              <Link to="/" className="brand">
                <span className="brand-mark">
                  <Logo size={20} />
                </span>
                <span>
                  SCAM SHIELD <em>AI</em>
                </span>
              </Link>
              <p>
                AI-powered scam detection that helps people worldwide recognise phishing, fraud and social
                engineering before they lose money or data.
              </p>
            </div>
            <div>
              <h4>Product</h4>
              <ul className="footer-links">
                <li>
                  <Link to="/scan">Scan a message</Link>
                </li>
                <li>
                  <Link to="/pricing">Pricing</Link>
                </li>
                <li>
                  <Link to="/dashboard">Dashboard</Link>
                </li>
                <li>
                  <Link to="/history">History</Link>
                </li>
              </ul>
            </div>
            <div>
              <h4>Account</h4>
              <ul className="footer-links">
                <li>
                  <Link to="/register">Create account</Link>
                </li>
                <li>
                  <Link to="/login">Sign in</Link>
                </li>
                <li>
                  <Link to="/pricing">Upgrade to Premium</Link>
                </li>
              </ul>
            </div>
            <div>
              <h4>Safety first</h4>
              <ul className="footer-links">
                <li>Passwords are hashed with bcrypt</li>
                <li>Sessions use secure httpOnly cookies</li>
                <li>Your pasted content stays private</li>
              </ul>
            </div>
          </div>
          <div className="footer-bottom">
            <span>© {new Date().getFullYear()} SCAM SHIELD AI. Built for internet users worldwide.</span>
            <span>{DISCLAIMER}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
