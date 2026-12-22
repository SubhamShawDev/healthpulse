import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import api, { getErrorMessage, getFieldErrors } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import {
  validateName,
  validateEmail,
  validatePersonalInfo,
  validateDoctorInfo,
  focusFirstError,
} from '../utils/validators';
import { parseProfileFile } from '../utils/profileImport';
import FormInput from '../components/FormInput';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import PersonalInfoFields from '../components/PersonalInfoFields';
import DoctorInfoFields from '../components/DoctorInfoFields';

const MAX_IMPORT_SIZE = 100 * 1024; // 100 KB is plenty for a profile file

// Copies the saved user into a plain object the form can edit
function userToForm(user) {
  return {
    name: user.name || '',
    email: user.email || '',
    age: user.age ?? '',
    gender: user.gender || '',
    height: user.height ?? '',
    weight: user.weight ?? '',
    medicalConditions: user.medicalConditions || [],
    noKnownConditions: user.noKnownConditions || false,
    specialization: user.doctorProfile?.specialization || '',
    qualification: user.doctorProfile?.qualification || '',
    experienceYears: user.doctorProfile?.experienceYears ?? '',
    clinicAddress: user.doctorProfile?.clinicAddress || '',
    about: user.doctorProfile?.about || '',
  };
}

// Body Mass Index = weight (kg) / height (m) squared - a standard, simple measure
function getBmi(height, weight) {
  if (!height || !weight) return null;
  const bmi = weight / (height / 100) ** 2;
  let category = 'Obese';
  if (bmi < 18.5) category = 'Underweight';
  else if (bmi < 25) category = 'Normal weight';
  else if (bmi < 30) category = 'Overweight';
  return { value: bmi.toFixed(1), category };
}

// A label + value pair in view mode
function InfoItem({ label, value }) {
  return (
    <div className="col-sm-6 col-lg-4 mb-3">
      <div className="hp-label-muted">{label}</div>
      <div className="fw-semibold">{value === '' || value === undefined || value === null ? '-' : value}</div>
    </div>
  );
}

const APPROVAL_INFO = {
  pending: { type: 'warning', text: 'Your doctor account is waiting for admin approval. Patients cannot see you yet.' },
  approved: { type: 'success', text: 'Your doctor account is approved. Patients can find and book you.' },
  rejected: {
    type: 'danger',
    text: 'Your doctor account was not approved. Please check your details and contact the administrator.',
  },
};

function Profile() {
  const { updateUser } = useAuth();
  const location = useLocation();
  const fileInputRef = useRef(null);

  const [profile, setProfile] = useState(null); // the saved profile from MongoDB
  const [form, setForm] = useState(null); // the values being edited
  const [isEditing, setIsEditing] = useState(false);
  const [errors, setErrors] = useState({});
  const [alert, setAlert] = useState(location.state?.message ? { type: 'success', message: location.state.message } : null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Load the profile from the server when the page opens
  useEffect(() => {
    api
      .get('/profile')
      .then((res) => {
        setProfile(res.data.user);
        setForm(userToForm(res.data.user));
      })
      .catch((error) => setAlert({ type: 'danger', message: getErrorMessage(error) }))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner text="Loading your profile..." />;
  if (!profile) return <AlertMessage type="danger" message={alert?.message || 'Could not load your profile.'} />;

  const role = profile.role;

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: undefined });
  }

  function handleConditionsChange(conditions, noKnownConditions) {
    setForm({ ...form, medicalConditions: conditions, noKnownConditions });
    setErrors({ ...errors, medicalConditions: undefined });
  }

  function startEditing() {
    setForm(userToForm(profile));
    setErrors({});
    setAlert(null);
    setIsEditing(true);
  }

  function cancelEditing() {
    setForm(userToForm(profile)); // throw away unsaved changes
    setErrors({});
    setAlert(null);
    setIsEditing(false);
  }

  function validateForm(values) {
    let newErrors = {};
    const nameError = validateName(values.name);
    if (nameError) newErrors.name = nameError;
    const emailError = validateEmail(values.email);
    if (emailError) newErrors.email = emailError;
    if (role === 'user') newErrors = { ...newErrors, ...validatePersonalInfo(values) };
    if (role === 'doctor') newErrors = { ...newErrors, ...validateDoctorInfo(values) };
    return newErrors;
  }

  async function handleSave(e) {
    e.preventDefault();
    setAlert(null);

    const newErrors = validateForm(form);
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setAlert({ type: 'danger', message: 'Please correct the highlighted fields before saving.' });
      focusFirstError(newErrors);
      return;
    }

    setSaving(true);
    try {
      const res = await api.put('/profile', form);
      setProfile(res.data.user);
      setForm(userToForm(res.data.user));
      updateUser(res.data.user); // keeps the name in the navbar up to date
      setIsEditing(false);
      setAlert({ type: 'success', message: res.data.message });
    } catch (error) {
      const fieldErrors = getFieldErrors(error);
      setErrors(fieldErrors);
      setAlert({ type: 'danger', message: getErrorMessage(error) });
      focusFirstError(fieldErrors);
    } finally {
      setSaving(false);
    }
  }

  // Import: read a JSON/CSV file in the browser, put its values in the form, and let the user review and Save
  function handleImportFile(e) {
    const file = e.target.files[0];
    e.target.value = ''; // allows choosing the same file again later
    if (!file) return;

    if (!/\.(json|csv)$/i.test(file.name)) {
      setAlert({ type: 'danger', message: 'Please choose a .json or .csv file.' });
      return;
    }
    if (file.size > MAX_IMPORT_SIZE) {
      setAlert({ type: 'danger', message: 'The file is too large. Profile files must be smaller than 100 KB.' });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = parseProfileFile(String(reader.result), file.name);
        const base = isEditing ? form : userToForm(profile);
        const merged = { ...base, ...imported };
        if (imported.medicalConditions) merged.noKnownConditions = imported.medicalConditions.length === 0;

        setForm(merged);
        setIsEditing(true);
        const importErrors = validateForm(merged);
        setErrors(importErrors);

        const fieldCount = Object.keys(imported).length;
        if (Object.keys(importErrors).length > 0) {
          setAlert({
            type: 'warning',
            message: `Imported ${fieldCount} field(s) from ${file.name}, but some values need fixing. Correct the highlighted fields, then click Save.`,
          });
        } else {
          setAlert({
            type: 'info',
            message: `Imported ${fieldCount} field(s) from ${file.name}. Review the values and click Save to keep them.`,
          });
        }
      } catch (error) {
        setAlert({ type: 'danger', message: error.message });
      }
    };
    reader.onerror = () => setAlert({ type: 'danger', message: 'The file could not be read. Please try again.' });
    reader.readAsText(file);
  }

  const bmi = role === 'user' ? getBmi(profile.height, profile.weight) : null;
  const approval = role === 'doctor' ? APPROVAL_INFO[profile.doctorProfile?.approvalStatus] : null;

  return (
    <div className="mx-auto" style={{ maxWidth: 900 }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h1 className="h3 fw-bold mb-0">My Profile</h1>
          <p className="text-secondary mb-0">
            {role === 'user' && 'Your personal health information is used to personalise your recommendations.'}
            {role === 'doctor' && 'Your professional details are shown to patients once approved.'}
            {role === 'admin' && 'Your administrator account details.'}
          </p>
        </div>

        {!isEditing && (
          <div className="d-flex gap-2">
            {role === 'user' && (
              <button type="button" className="btn btn-outline-primary" onClick={() => fileInputRef.current.click()}>
                <i className="bi bi-upload me-1" aria-hidden="true"></i>Import from file
              </button>
            )}
            <button type="button" className="btn btn-primary" onClick={startEditing}>
              <i className="bi bi-pencil-square me-1" aria-hidden="true"></i>Edit
            </button>
          </div>
        )}
      </div>

      {/* Hidden file picker used by the Import buttons */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.csv,application/json,text/csv"
        className="d-none"
        onChange={handleImportFile}
        aria-label="Choose a profile file to import"
      />

      {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}
      {approval && <AlertMessage type={approval.type} message={approval.text} />}

      {!isEditing ? (
        // ---------- VIEW MODE ----------
        <>
          <div className="card hp-card mb-4">
            <div className="card-body p-4">
              <h2 className="h5 fw-bold mb-3">
                <i className="bi bi-person-vcard text-primary me-2" aria-hidden="true"></i>Account
              </h2>
              <div className="row">
                <InfoItem label="Full name" value={profile.name} />
                <InfoItem label="Email" value={profile.email} />
                <InfoItem label="Member since" value={new Date(profile.createdAt).toLocaleDateString()} />
              </div>
            </div>
          </div>

          {role === 'user' && (
            <div className="card hp-card mb-4">
              <div className="card-body p-4">
                <h2 className="h5 fw-bold mb-3">
                  <i className="bi bi-clipboard2-pulse text-primary me-2" aria-hidden="true"></i>Personal health
                  information
                </h2>
                <div className="row">
                  <InfoItem label="Age" value={`${profile.age} years`} />
                  <InfoItem label="Gender" value={profile.gender} />
                  <InfoItem label="Height" value={`${profile.height} cm`} />
                  <InfoItem label="Weight" value={`${profile.weight} kg`} />
                  {bmi && <InfoItem label="Body Mass Index (BMI)" value={`${bmi.value} (${bmi.category})`} />}
                </div>
                <div className="hp-label-muted mb-2">Medical conditions</div>
                {profile.medicalConditions.length > 0 ? (
                  <ul className="list-unstyled d-flex flex-wrap gap-2 mb-0">
                    {profile.medicalConditions.map((condition) => (
                      <li key={condition} className="badge hp-tag rounded-pill px-3 py-2">
                        {condition}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mb-0 fw-semibold">No known medical conditions</p>
                )}
              </div>
            </div>
          )}

          {role === 'doctor' && (
            <div className="card hp-card mb-4">
              <div className="card-body p-4">
                <h2 className="h5 fw-bold mb-3">
                  <i className="bi bi-hospital text-primary me-2" aria-hidden="true"></i>Professional details
                </h2>
                <div className="row">
                  <InfoItem label="Specialization" value={profile.doctorProfile.specialization} />
                  <InfoItem label="Qualification" value={profile.doctorProfile.qualification} />
                  <InfoItem label="Experience" value={`${profile.doctorProfile.experienceYears} years`} />
                  <InfoItem label="Clinic address" value={profile.doctorProfile.clinicAddress} />
                </div>
                <div className="hp-label-muted">About</div>
                <p className="mb-0">{profile.doctorProfile.about || '-'}</p>
              </div>
            </div>
          )}
        </>
      ) : (
        // ---------- EDIT MODE ----------
        <form className="card hp-card" onSubmit={handleSave} noValidate>
          <div className="card-body p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
              <h2 className="h5 fw-bold mb-0">Edit profile</h2>
              {role === 'user' && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  onClick={() => fileInputRef.current.click()}
                >
                  <i className="bi bi-upload me-1" aria-hidden="true"></i>Import from file
                </button>
              )}
            </div>

            <div className="row">
              <div className="col-md-6">
                <FormInput
                  label="Full name"
                  name="name"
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
                  value={form.email}
                  onChange={handleChange}
                  error={errors.email}
                  required
                />
              </div>
            </div>

            {role === 'user' && (
              <PersonalInfoFields
                values={form}
                errors={errors}
                onChange={handleChange}
                onConditionsChange={handleConditionsChange}
              />
            )}
            {role === 'doctor' && <DoctorInfoFields values={form} errors={errors} onChange={handleChange} />}

            <div className="d-flex justify-content-end gap-2 mt-2">
              <button type="button" className="btn btn-outline-secondary" onClick={cancelEditing} disabled={saving}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? (
                  <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>
                ) : (
                  <i className="bi bi-save me-1" aria-hidden="true"></i>
                )}
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}

export default Profile;
