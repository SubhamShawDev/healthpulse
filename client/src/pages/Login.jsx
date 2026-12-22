import { useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage, getFieldErrors } from '../api/axios';
import { validateEmail, focusFirstError } from '../utils/validators';
import FormInput from '../components/FormInput';
import AlertMessage from '../components/AlertMessage';

// Where each role goes after logging in (unless they were heading to a specific page)
const HOME_BY_ROLE = { user: '/dashboard', doctor: '/appointments', admin: '/admin/users' };

function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // Set to true just before logging in, so the 'already logged in' redirect below
  // does not replace our own navigation (which carries the success message)
  const isSubmittingRef = useRef(false);

  // Already logged in? No need to show the login form.
  if (user && !isSubmittingRef.current) return <Navigate to={HOME_BY_ROLE[user.role]} replace />;

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: undefined });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setAlert(null);

    const newErrors = {};
    const emailError = validateEmail(form.email);
    if (emailError) newErrors.email = emailError;
    if (!form.password) newErrors.password = 'Password is required.';
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      focusFirstError(newErrors);
      return;
    }

    setSubmitting(true);
    isSubmittingRef.current = true;
    try {
      const data = await login(form.email.trim(), form.password);
      const goTo = location.state?.from || HOME_BY_ROLE[data.user.role];
      navigate(goTo, { replace: true, state: { message: data.message } });
    } catch (error) {
      isSubmittingRef.current = false;
      setErrors(getFieldErrors(error));
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card hp-card hp-auth-card mx-auto" style={{ maxWidth: 480 }}>
      <div className="card-body p-4 p-md-5">
        <h1 className="h3 fw-bold mb-1">Log in</h1>
        <p className="text-secondary mb-4">Welcome back to Healthpulse.</p>

        {searchParams.get('expired') && (
          <AlertMessage type="warning" message="Your session has expired. Please log in again." />
        )}
        {location.state?.loggedOut && <AlertMessage type="success" message="You have been logged out." />}
        {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

        <form onSubmit={handleSubmit} noValidate>
          <FormInput
            label="Email address"
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={handleChange}
            error={errors.email}
            required
          />

          <div className="mb-3">
            <label htmlFor="field-password" className="form-label fw-medium">
              Password
              <span className="text-danger ms-1" aria-hidden="true">
                *
              </span>
            </label>
            <div className="input-group has-validation">
              <input
                id="field-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className={`form-control ${errors.password ? 'is-invalid' : ''}`}
                value={form.password}
                onChange={handleChange}
                required
                aria-invalid={errors.password ? 'true' : 'false'}
                aria-describedby={errors.password ? 'field-password-error' : undefined}
              />
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                <i className={`bi ${showPassword ? 'bi-eye-slash' : 'bi-eye'}`} aria-hidden="true"></i>
              </button>
              {errors.password && (
                <div id="field-password-error" className="invalid-feedback">
                  {errors.password}
                </div>
              )}
            </div>
          </div>

          <button type="submit" className="btn btn-primary w-100" disabled={submitting}>
            {submitting && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>}
            {submitting ? 'Logging in...' : 'Log in'}
          </button>
        </form>

        <p className="text-center mt-4 mb-0">
          New to Healthpulse? <Link to="/register">Create an account</Link>
        </p>
      </div>
    </div>
  );
}

export default Login;
