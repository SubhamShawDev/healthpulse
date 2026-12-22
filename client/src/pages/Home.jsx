import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AlertMessage from '../components/AlertMessage';

const FEATURES = [
  {
    icon: 'bi-person-vcard',
    title: 'Personal health profile',
    text: 'Keep your age, height, weight and medical conditions in one place.',
  },
  {
    icon: 'bi-activity',
    title: 'Fitness tracking',
    text: 'Log running, cycling and gym workouts and follow your progress.',
  },
  {
    icon: 'bi-heart-pulse',
    title: 'Vital signs',
    text: 'Record blood pressure, heart rate and weight, and get alerts for unusual readings.',
  },
  {
    icon: 'bi-lightbulb',
    title: 'Personal recommendations',
    text: 'Receive health suggestions based on your own profile.',
  },
  {
    icon: 'bi-calendar2-check',
    title: 'Doctor appointments',
    text: 'Book available slots, share your reports and talk to your doctor.',
  },
  {
    icon: 'bi-book',
    title: 'Health library',
    text: 'Read articles, watch videos and listen to podcasts about wellness.',
  },
];

const ROLE_HOME = {
  user: { to: '/dashboard', label: 'Go to my dashboard' },
  doctor: { to: '/appointments', label: 'Go to my appointments' },
  admin: { to: '/admin/users', label: 'Manage users and doctors' },
};

function Home() {
  const { user } = useAuth();
  const location = useLocation();

  return (
    <>
      {location.state?.denied && (
        <AlertMessage type="warning" message="You do not have permission to open that page." />
      )}

      <section className="hp-hero p-4 p-md-5 mb-5">
        <div className="row align-items-center">
          <div className="col-lg-8">
            <h1 className="display-6 fw-bold">Take charge of your health with Healthpulse</h1>
            <p className="lead mb-4">
              Track your fitness, monitor your vital signs and stay connected with your doctor - all in one place.
            </p>
            {user ? (
              <Link to={ROLE_HOME[user.role].to} className="btn btn-light btn-lg">
                {ROLE_HOME[user.role].label}
              </Link>
            ) : (
              <div className="d-flex flex-wrap gap-2">
                <Link to="/register" className="btn btn-light btn-lg">
                  Create a free account
                </Link>
                <Link to="/login" className="btn btn-outline-light btn-lg">
                  Log in
                </Link>
              </div>
            )}
          </div>
          <div className="col-lg-4 text-center d-none d-lg-block">
            <i className="bi bi-heart-pulse-fill" style={{ fontSize: '9rem', opacity: 0.85 }} aria-hidden="true"></i>
          </div>
        </div>
      </section>

      <section aria-labelledby="features-heading">
        <h2 id="features-heading" className="h4 mb-4">
          What you can do with Healthpulse
        </h2>
        <div className="row g-4">
          {FEATURES.map((feature) => (
            <div className="col-md-6 col-lg-4" key={feature.title}>
              <div className="card hp-card h-100">
                <div className="card-body">
                  <span className="hp-feature-icon mb-3">
                    <i className={`bi ${feature.icon}`} aria-hidden="true"></i>
                  </span>
                  <h3 className="h6 fw-bold">{feature.title}</h3>
                  <p className="text-secondary mb-0">{feature.text}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

export default Home;
