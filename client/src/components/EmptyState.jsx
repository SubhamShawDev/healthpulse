// Shown when a list has nothing in it yet, with an optional action button
function EmptyState({ icon = 'bi-inbox', title, text, children }) {
  return (
    <div className="text-center text-secondary py-5 px-3">
      <i className={`bi ${icon} text-primary d-block mb-2`} style={{ fontSize: '2.5rem' }} aria-hidden="true"></i>
      <p className="fw-semibold text-body mb-1">{title}</p>
      {text && <p className="mb-3">{text}</p>}
      {children}
    </div>
  );
}

export default EmptyState;
