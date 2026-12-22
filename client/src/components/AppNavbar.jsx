import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';

// Menu for each role. An item with "items" becomes a dropdown.
const MENU_BY_ROLE = {
  user: [
    { to: '/dashboard', label: 'Dashboard', icon: 'bi-speedometer2' },
    {
      label: 'My health',
      icon: 'bi-heart-pulse',
      items: [
        { to: '/fitness', label: 'Fitness', icon: 'bi-activity' },
        { to: '/goals', label: 'Goals', icon: 'bi-bullseye' },
        { to: '/vitals', label: 'Vital signs', icon: 'bi-heart-pulse' },
        { to: '/recommendations', label: 'Recommendations', icon: 'bi-lightbulb' },
      ],
    },
    {
      label: 'Care',
      icon: 'bi-hospital',
      items: [
        { to: '/doctors', label: 'Find a doctor', icon: 'bi-search' },
        { to: '/appointments', label: 'My appointments', icon: 'bi-calendar2-check' },
        { to: '/messages', label: 'Messages', icon: 'bi-chat-dots' },
        { to: '/records', label: 'My records', icon: 'bi-folder2-open' },
      ],
    },
    {
      label: 'Learn',
      icon: 'bi-book',
      items: [
        { to: '/library', label: 'Health library', icon: 'bi-book' },
        { to: '/reading-list', label: 'My reading list', icon: 'bi-bookmarks' },
        { to: '/forum', label: 'Community forum', icon: 'bi-chat-square-text' },
      ],
    },
    { to: '/friends', label: 'Friends', icon: 'bi-people' },
  ],
  doctor: [
    { to: '/appointments', label: 'Appointments', icon: 'bi-calendar2-check' },
    { to: '/doctor/slots', label: 'My slots', icon: 'bi-calendar-plus' },
    { to: '/doctor/patients', label: 'Patient records', icon: 'bi-folder2-open' },
    { to: '/messages', label: 'Messages', icon: 'bi-chat-dots' },
    {
      label: 'Learn',
      icon: 'bi-book',
      items: [
        { to: '/library', label: 'Health library', icon: 'bi-book' },
        { to: '/forum', label: 'Community forum', icon: 'bi-chat-square-text' },
      ],
    },
  ],
  admin: [
    { to: '/admin/users', label: 'Manage users', icon: 'bi-people' },
    { to: '/admin/library', label: 'Manage library', icon: 'bi-book' },
    { to: '/forum', label: 'Moderate forum', icon: 'bi-shield-check' },
  ],
};

const ROLE_LABELS = { user: 'User', doctor: 'Doctor', admin: 'Admin' };

function AppNavbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  function handleLogout() {
    logout();
    navigate('/login', { state: { loggedOut: true } });
  }

  const menu = user ? MENU_BY_ROLE[user.role] || [] : [];

  return (
    <nav className="navbar navbar-expand-lg navbar-dark hp-navbar" aria-label="Main navigation">
      <div className="container">
        <Link className="navbar-brand fw-bold d-flex align-items-center gap-2" to="/">
          <i className="bi bi-heart-pulse-fill" aria-hidden="true"></i>
          Healthpulse
        </Link>

        <button className="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav"
          aria-controls="mainNav" aria-expanded="false" aria-label="Toggle navigation menu">
          <span className="navbar-toggler-icon"></span>
        </button>

        <div className="collapse navbar-collapse" id="mainNav">
          <ul className="navbar-nav me-auto">
            <li className="nav-item">
              <NavLink className="nav-link" to="/" end>Home</NavLink>
            </li>
            {menu.map((entry) =>
              entry.items ? (
                <li className="nav-item dropdown" key={entry.label}>
                  <button type="button" data-bs-toggle="dropdown" aria-expanded="false"
                    className={`nav-link dropdown-toggle btn btn-link ${entry.items.some((i) => location.pathname.startsWith(i.to)) ? 'active' : ''}`}>
                    <i className={`bi ${entry.icon} me-1`} aria-hidden="true"></i>{entry.label}
                  </button>
                  <ul className="dropdown-menu">
                    {entry.items.map((item) => (
                      <li key={item.to}>
                        <NavLink className="dropdown-item" to={item.to}>
                          <i className={`bi ${item.icon} me-2`} aria-hidden="true"></i>{item.label}
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                </li>
              ) : (
                <li className="nav-item" key={entry.to}>
                  <NavLink className="nav-link" to={entry.to}>
                    <i className={`bi ${entry.icon} me-1`} aria-hidden="true"></i>{entry.label}
                  </NavLink>
                </li>
              )
            )}
          </ul>

          <ul className="navbar-nav align-items-lg-center">
            {!user && (
              <>
                <li className="nav-item"><NavLink className="nav-link" to="/login">Log in</NavLink></li>
                <li className="nav-item">
                  <NavLink className="btn btn-light btn-sm ms-lg-2 mt-2 mt-lg-0" to="/register">Register</NavLink>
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
                <button className="nav-link dropdown-toggle btn btn-link" type="button" data-bs-toggle="dropdown" aria-expanded="false">
                  <i className="bi bi-person-circle me-1" aria-hidden="true"></i>
                  {user.name}
                  <span className="badge bg-light text-dark ms-2">{ROLE_LABELS[user.role]}</span>
                </button>
                <ul className="dropdown-menu dropdown-menu-end">
                  <li>
                    <Link className="dropdown-item" to="/profile">
                      <i className="bi bi-person me-2" aria-hidden="true"></i>My profile
                    </Link>
                  </li>
                  <li><hr className="dropdown-divider" /></li>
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
