import FormInput from './FormInput';
import MedicalConditionsInput from './MedicalConditionsInput';
import { GENDERS, LIMITS } from '../utils/validators';

// The personal health fields from Story 1.
// Used by both the Register page and the Profile page, so the form is written only once.
function PersonalInfoFields({ values, errors, onChange, onConditionsChange }) {
  return (
    <>
      <div className="row">
        <div className="col-md-6">
          <FormInput
            label="Age (years)"
            name="age"
            type="number"
            min={LIMITS.age.min}
            max={LIMITS.age.max}
            step="1"
            value={values.age}
            onChange={onChange}
            error={errors.age}
            required
          />
        </div>
        <div className="col-md-6">
          <FormInput
            label="Gender"
            name="gender"
            options={GENDERS}
            placeholder="Select gender"
            value={values.gender}
            onChange={onChange}
            error={errors.gender}
            required
          />
        </div>
        <div className="col-md-6">
          <FormInput
            label="Height (cm)"
            name="height"
            type="number"
            min={LIMITS.height.min}
            max={LIMITS.height.max}
            step="0.1"
            value={values.height}
            onChange={onChange}
            error={errors.height}
            helpText={`Between ${LIMITS.height.min} and ${LIMITS.height.max} cm`}
            required
          />
        </div>
        <div className="col-md-6">
          <FormInput
            label="Weight (kg)"
            name="weight"
            type="number"
            min={LIMITS.weight.min}
            max={LIMITS.weight.max}
            step="0.1"
            value={values.weight}
            onChange={onChange}
            error={errors.weight}
            helpText={`Between ${LIMITS.weight.min} and ${LIMITS.weight.max} kg`}
            required
          />
        </div>
      </div>

      <MedicalConditionsInput
        conditions={values.medicalConditions}
        noKnownConditions={values.noKnownConditions}
        onChange={onConditionsChange}
        error={errors.medicalConditions}
      />
    </>
  );
}

export default PersonalInfoFields;
