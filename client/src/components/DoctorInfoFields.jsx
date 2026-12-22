import FormInput from './FormInput';
import { SPECIALIZATIONS, LIMITS } from '../utils/validators';

// Professional details for doctor accounts. Used by the Register and Profile pages.
function DoctorInfoFields({ values, errors, onChange }) {
  return (
    <div className="row">
      <div className="col-md-6">
        <FormInput
          label="Specialization"
          name="specialization"
          options={SPECIALIZATIONS}
          placeholder="Select specialization"
          value={values.specialization}
          onChange={onChange}
          error={errors.specialization}
          required
        />
      </div>
      <div className="col-md-6">
        <FormInput
          label="Qualification"
          name="qualification"
          placeholder="e.g. MBBS, MD (Cardiology)"
          value={values.qualification}
          onChange={onChange}
          error={errors.qualification}
          required
        />
      </div>
      <div className="col-md-6">
        <FormInput
          label="Years of experience"
          name="experienceYears"
          type="number"
          min={LIMITS.experienceYears.min}
          max={LIMITS.experienceYears.max}
          step="1"
          value={values.experienceYears}
          onChange={onChange}
          error={errors.experienceYears}
          required
        />
      </div>
      <div className="col-md-6">
        <FormInput
          label="Clinic address"
          name="clinicAddress"
          placeholder="Street, city"
          value={values.clinicAddress}
          onChange={onChange}
          error={errors.clinicAddress}
          required
        />
      </div>
      <div className="col-12">
        <FormInput
          label="About you (optional)"
          name="about"
          as="textarea"
          rows="3"
          maxLength={500}
          value={values.about}
          onChange={onChange}
          error={errors.about}
          helpText="A short introduction shown to patients (up to 500 characters)."
        />
      </div>
    </div>
  );
}

export default DoctorInfoFields;
