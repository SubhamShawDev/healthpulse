import { useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage, getFieldErrors } from '../api/axios';
import {
  validateName,
  validateEmail,
  validatePassword,
  validatePersonalInfo,
  validateDoctorInfo,
  focusFirstError,
} from '../utils/validators';
import FormInput from '../components/FormInput';
import AlertMessage from '../components/AlertMessage';
import PersonalInfoFields from '../components/PersonalInfoFields';
import DoctorInfoFields from '../components/DoctorInfoFields';

const EMPTY_FORM = {
  role: 'user',
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
  // user fields
  age: '',
  gender: '',
  height: '',
  weight: '',
  medicalConditions: [],
  noKnownConditions: false,
  // doctor fields
  specialization: '',
  qualification: '',
  experienceYears: '',
  clinicAddress: '',
  about: '',
};

function Register() {
  const { user, register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  // Set to true just before logging in, so the 'already logged in' redirect below
  // does not replace our own navigation (which carries the success message)
  const isSubmittingRef = useRef(false);

  if (user && !isSubmittingRef.current) return <Navigate to="/profile" replace />;

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: undefined });
  }

  function handleConditionsChange(conditions, noKnownConditions) {
    setForm({ ...form, medicalConditions: conditions, noKnownConditions });
    setErrors({ ...errors, medicalConditions: undefined });
  }

  function handleRoleChange(role) {
    setForm({ ...form, role });
    setErrors({});
    setAlert(null);
  }

  // Checks the whole form before sending it to the server
  function validateForm() {
    const newErrors = {};
    const nameError = validateName(form.name);
    if (nameError) newErrors.name = nameError;
    const emailError = validateEmail(form.email);
    if (emailError) newErrors.email = emailError;
    const passwordError = validatePassword(form.password);
    if (passwordError) newErrors.password = passwordError;
    if (!form.confirmPassword) newErrors.confirmPassword = 'Please confirm your password.';
    else if (form.password !== form.confirmPassword) newErrors.confirmPassword = 'Passwords do not match.';

    const roleErrors = form.role === 'doctor' ? validateDoctorInfo(form) : validatePersonalInfo(form);
    return { ...newErrors, ...roleErrors };
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setAlert(null);

    const newErrors = validateForm();
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setAlert({ type: 'danger', message: 'Please correct the highlighted fields.' });
      focusFirstError(newErrors);
      return;
    }

    // Send only the fields that belong to the chosen role
    const common = { role: form.role, name: form.name, email: form.email, password: form.password };
    const payload =
      form.role === 'doctor'
        ? {
            ...common,
            specialization: form.specialization,
            qualification: form.qualification,
            experienceYears: form.experienceYears,
            clinicAddress: form.clinicAddress,
            about: form.about,
          }
        : {
            ...common,
            age: form.age,
            gender: form.gender,
            height: form.height,
            weight: form.weight,
            medicalConditions: form.medicalConditions,
            noKnownConditions: form.noKnownConditions,
          };

    setSubmitting(true);
    isSubmittingRef.current = true;
    try {
      const data = await register(payload);
      navigate('/profile', { replace: true, state: { message: data.message } });
    } catch (error) {
      isSubmittingRef.current = false;
      const fieldErrors = getFieldErrors(error);
      setErrors(fieldErrors);
      setAlert({ type: 'danger', message: getErrorMessage(error) });
      focusFirstError(fieldErrors);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card hp-card hp-auth-card mx-auto">
      <div className="card-body p-4 p-md-5">
        <h1 className="h3 fw-bold mb-1">Create your account</h1>
        <p className="text-secondary mb-4">
          Fields marked with <span className="text-danger">*</span> are required.
        </p>

        {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

        <form onSubmit={handleSubmit} noValidate>
          {/* Role choice: patient (user) or doctor */}
          <fieldset className="mb-4">
            <legend className="form-label fw-medium fs-6">I am registering as</legend>
            <div className="btn-group w-100" role="group">
              <input
                type="radio"
                className="btn-check"
                name="role"
                id="role-user"
                checked={form.role === 'user'}
                onChange={() => handleRoleChange('user')}
              />
              <label className="btn btn-outline-primary" htmlFor="role-user">
                <i className="bi bi-person me-1" aria-hidden="true"></i>User / Patient
              </label>
              <input
                type="radio"
                className="btn-check"
                name="role"
                id="role-doctor"
                checked={form.role === 'doctor'}
                onChange={() => handleRoleChange('doctor')}
              />
              <label className="btn btn-outline-primary" htmlFor="role-doctor">
                <i className="bi bi-heart-pulse me-1" aria-hidden="true"></i>Doctor
              </label>
            </div>
            {form.role === 'doctor' && (
              <div className="form-text">Doctor accounts are reviewed and approved by the Healthpulse admin.</div>
            )}
          </fieldset>

          <h2 className="h6 text-uppercase text-secondary mb-3">Account details</h2>
          <div className="row">
            <div className="col-md-6">
              <FormInput
                label="Full name"
                name="name"
                autoComplete="name"
                value={form.name}
                onChange={handleChange}
                error={errors.name}
                required
              />
            </div>
            <div className="col-md-6">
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
            </div>
            <div className="col-md-6">
              <FormInput
                label="Password"
                name="password"
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={handleChange}
                error={errors.password}
                helpText="At least 8 characters, with a letter and a number."
                required
              />
            </div>
            <div className="col-md-6">
              <FormInput
                label="Confirm password"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={form.confirmPassword}
                onChange={handleChange}
                error={errors.confirmPassword}
                required
              />
            </div>
          </div>

          <h2 className="h6 text-uppercase text-secondary mt-2 mb-3">
            {form.role === 'doctor' ? 'Professional details' : 'Personal health information'}
          </h2>
          {form.role === 'doctor' ? (
            <DoctorInfoFields values={form} errors={errors} onChange={handleChange} />
          ) : (
            <PersonalInfoFields
              values={form}
              errors={errors}
              onChange={handleChange}
              onConditionsChange={handleConditionsChange}
            />
          )}

          <button type="submit" className="btn btn-primary w-100 mt-2" disabled={submitting}>
            {submitting && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>}
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="text-center mt-4 mb-0">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </div>
    </div>
  );
}

export default Register;
