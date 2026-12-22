// Shows a rating as stars. With onChange it becomes an input (radio buttons, keyboard friendly).
function StarRating({ value, onChange, name = 'rating', size = '' }) {
  if (!onChange) {
    const rounded = Math.round(value || 0);
    return (
      <span className={`text-warning ${size}`} role="img" aria-label={value ? `Rated ${value} out of 5` : 'Not rated yet'}>
        {[1, 2, 3, 4, 5].map((n) => (
          <i key={n} className={`bi ${n <= rounded ? 'bi-star-fill' : 'bi-star'}`} aria-hidden="true"></i>
        ))}
      </span>
    );
  }
  return (
    <fieldset className="d-flex gap-1 border-0 p-0 m-0">
      <legend className="visually-hidden">Rating</legend>
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} className="hp-star-label" title={`${n} star${n > 1 ? 's' : ''}`}>
          <input type="radio" className="visually-hidden" name={name} value={n} checked={value === n} onChange={() => onChange(n)} />
          <i className={`bi fs-4 text-warning ${n <= value ? 'bi-star-fill' : 'bi-star'}`} aria-hidden="true"></i>
          <span className="visually-hidden">{n} star{n > 1 ? 's' : ''}</span>
        </label>
      ))}
    </fieldset>
  );
}

export default StarRating;
