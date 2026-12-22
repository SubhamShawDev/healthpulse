import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';

// Links shown for each role. New stories will add their pages here.
const LINKS_BY_ROLE = {
  user: [
    { to: '/fitness', label: 'Fitness', icon: 'bi-activity' },
    { to: '/goals', label: 'Goals', icon: 'bi-bullseye' },
    { to: '/vitals', label: 'Vitals', icon: 'bi-heart-pulse' },
    { to: '/recommendations', label: 'Tips', icon: 'bi-lightbulb' },
    { to: '/friends', label: 'Friends', icon: 'bi-people' },
  ],
  doctor: [{ to: '/profile', label: 'My Profile', icon: 'bi-person-vcard' }],
  admin: [{ to: '/admin/users', label: 'Manage Users', icon: 'bi-people' }],
};

const ROLE_LABELS = { user: 'User', doctor: 'Doctor', admin: 'Admin' };

function AppNavbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login', { state: { loggedOut: true } });
  }

  const links = user ? LINKS_BY_ROLE[user.role] || [] : [];

  return (
    <nav className="navbar navbar-expand-lg navbar-dark hp-navbar" aria-label="Main navigation">
      <div className="container">
        <Link className="navbar-brand fw-bold d-flex align-items-center gap-2" to="/">
          <i className="bi bi-heart-pulse-fill" aria-hidden="true"></i>
          Healthpulse
        </Link>

        <button
          className="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#mainNav"
          aria-controls="mainNav"
          aria-expanded="false"
          aria-label="Toggle navigation menu"
        >
          <span className="navbar-toggler-icon"></span>
        </button>

        <div className="collapse navbar-collapse" id="mainNav">
          <ul className="navbar-nav me-auto">
            <li className="nav-item">
              <NavLink className="nav-link" to="/" end>
                Home
              </NavLink>
            </li>
            {links.map((link) => (
              <li className="nav-item" key={link.to}>
                <NavLink className="nav-link" to={link.to}>
                  <i className={`bi ${link.icon} me-1`} aria-hidden="true"></i>
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>

          <ul className="navbar-nav">
            {!user && (
              <>
                <li className="nav-item">
                  <NavLink className="nav-link" to="/login">
                    Log in
                  </NavLink>
                </li>
                <li className="nav-item">
                  <NavLink className="btn btn-light btn-sm ms-lg-2 mt-2 mt-lg-0" to="/register">
                    Register
                  </NavLink>
                </li>
              </>
            )}

            {user && (
              <li className="nav-item">
                <NotificationBell />
              </li>
            )}
            {user && (
              <li className="nav-item dropdown">
                <button
                  className="nav-link dropdown-toggle btn btn-link"
                  type="button"
                  data-bs-toggle="dropdown"
                  aria-expanded="false"
                >
                  <i className="bi bi-person-circle me-1" aria-hidden="true"></i>
                  {user.name}
                  <span className="badge bg-light text-dark ms-2">{ROLE_LABELS[user.role]}</span>
                </button>
                <ul className="dropdown-menu dropdown-menu-end">
                  <li>
                    <Link className="dropdown-item" to="/profile">
                      <i className="bi bi-person me-2" aria-hidden="true"></i>My Profile
                    </Link>
                  </li>
                  <li>
                    <hr className="dropdown-divider" />
                  </li>
                  <li>
                    <button className="dropdown-item text-danger" type="button" onClick={handleLogout}>
                      <i className="bi bi-box-arrow-right me-2" aria-hidden="true"></i>Log out
                    </button>
                  </li>
                </ul>
              </li>
            )}
          </ul>
        </div>
      </div>
    </nav>
  );
}

export default AppNavbar;
