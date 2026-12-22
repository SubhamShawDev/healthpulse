import { useState } from 'react';
import { validateCondition } from '../utils/validators';

// Suggestions shown while typing (the user can still type anything valid)
const COMMON_CONDITIONS = [
  'Asthma',
  'Type 1 Diabetes',
  'Type 2 Diabetes',
  'Hypertension',
  'High Cholesterol',
  'Heart Disease',
  'Thyroid Disorder',
  'Arthritis',
  'Migraine',
  'Anaemia',
  'PCOS',
  'Chronic Kidney Disease',
  'COPD',
  'Depression',
  'Anxiety',
];

// Lets the user build a list of medical conditions as removable tags,
// or confirm they have none. onChange(conditionsArray, noKnownConditions)
function MedicalConditionsInput({ conditions, noKnownConditions, onChange, error }) {
  const [text, setText] = useState('');
  const [localError, setLocalError] = useState('');

  function addCondition() {
    const problem = validateCondition(text, conditions);
    if (problem) {
      setLocalError(problem);
      return;
    }
    onChange([...conditions, text.trim().replace(/\s+/g, ' ')], false);
    setText('');
    setLocalError('');
  }

  function removeCondition(conditionToRemove) {
    onChange(
      conditions.filter((c) => c !== conditionToRemove),
      noKnownConditions
    );
  }

  function handleKeyDown(e) {
    // Pressing Enter adds the condition instead of submitting the whole form
    if (e.key === 'Enter') {
      e.preventDefault();
      addCondition();
    }
  }

  function handleNoneChange(e) {
    // Ticking "none" clears the list, because the two options cannot both be true
    onChange(e.target.checked ? [] : conditions, e.target.checked);
    setLocalError('');
  }

  const shownError = localError || error;

  return (
    <fieldset className="mb-3">
      <legend className="form-label fw-medium fs-6 mb-2">
        Medical conditions
        <span className="text-danger ms-1" aria-hidden="true">
          *
        </span>
      </legend>

      <div className="input-group">
        <label htmlFor="field-medicalConditions" className="visually-hidden">
          Type a medical condition
        </label>
        <input
          id="field-medicalConditions"
          type="text"
          className={`form-control ${shownError ? 'is-invalid' : ''}`}
          placeholder="e.g. Asthma"
          list="common-conditions"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setLocalError('');
          }}
          onKeyDown={handleKeyDown}
          disabled={noKnownConditions}
          aria-invalid={shownError ? 'true' : 'false'}
          aria-describedby="conditions-help conditions-error"
        />
        <button type="button" className="btn btn-outline-primary" onClick={addCondition} disabled={noKnownConditions}>
          <i className="bi bi-plus-lg me-1" aria-hidden="true"></i>Add
        </button>
      </div>
      <datalist id="common-conditions">
        {COMMON_CONDITIONS.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <div id="conditions-help" className="form-text">
        Type a condition and press Enter or click Add. You can add up to 15.
      </div>
      <div id="conditions-error" className="text-danger small mt-1" aria-live="polite">
        {shownError}
      </div>

      {conditions.length > 0 && (
        <ul className="list-unstyled d-flex flex-wrap gap-2 mt-2 mb-0" aria-label="Your medical conditions">
          {conditions.map((condition) => (
            <li key={condition} className="badge hp-tag rounded-pill d-flex align-items-center gap-2 px-3 py-2">
              {condition}
              <button
                type="button"
                className="btn-close"
                aria-label={`Remove ${condition}`}
                onClick={() => removeCondition(condition)}
              ></button>
            </li>
          ))}
        </ul>
      )}

      <div className="form-check mt-3">
        <input
          className="form-check-input"
          type="checkbox"
          id="field-noKnownConditions"
          checked={noKnownConditions}
          onChange={handleNoneChange}
        />
        <label className="form-check-label" htmlFor="field-noKnownConditions">
          I have no known medical conditions
        </label>
      </div>
    </fieldset>
  );
}

export default MedicalConditionsInput;
