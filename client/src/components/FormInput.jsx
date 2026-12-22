// One reusable form field: label + input (or select / textarea) + error message.
// - Pass "options" to get a <select>.
// - Pass as="textarea" to get a <textarea>.
// The error text is linked to the input with aria-describedby so screen readers read it.
function FormInput({
  label,
  name,
  type = 'text',
  value,
  onChange,
  error,
  required = false,
  helpText,
  options,
  as,
  placeholder,
  ...rest
}) {
  const id = `field-${name}`;
  const errorId = `${id}-error`;
  const helpId = `${id}-help`;
  const describedBy = [error ? errorId : null, helpText ? helpId : null].filter(Boolean).join(' ') || undefined;

  const commonProps = {
    id,
    name,
    value: value ?? '',
    onChange,
    required,
    'aria-invalid': error ? 'true' : 'false',
    'aria-describedby': describedBy,
    ...rest,
  };

  let field;
  if (options) {
    field = (
      <select className={`form-select ${error ? 'is-invalid' : ''}`} {...commonProps}>
        <option value="">{placeholder || 'Select...'}</option>
        {options.map((option) => {
          // An option can be a plain string or an object { value, label }
          const optionValue = typeof option === 'object' ? option.value : option;
          const optionLabel = typeof option === 'object' ? option.label : option;
          return (
            <option key={optionValue} value={optionValue}>
              {optionLabel}
            </option>
          );
        })}
      </select>
    );
  } else if (as === 'textarea') {
    field = <textarea className={`form-control ${error ? 'is-invalid' : ''}`} placeholder={placeholder} {...commonProps} />;
  } else {
    field = (
      <input type={type} className={`form-control ${error ? 'is-invalid' : ''}`} placeholder={placeholder} {...commonProps} />
    );
  }

  return (
    <div className="mb-3">
      <label htmlFor={id} className="form-label fw-medium">
        {label}
        {required && (
          <span className="text-danger ms-1" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {field}
      {helpText && (
        <div id={helpId} className="form-text">
          {helpText}
        </div>
      )}
      {error && (
        <div id={errorId} className="invalid-feedback">
          {error}
        </div>
      )}
    </div>
  );
}

export default FormInput;
