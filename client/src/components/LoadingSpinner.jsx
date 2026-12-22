function LoadingSpinner({ text = 'Loading...' }) {
  return (
    <div className="d-flex flex-column align-items-center justify-content-center py-5" role="status" aria-live="polite">
      <div className="spinner-border text-primary" aria-hidden="true"></div>
      <span className="mt-2 text-secondary">{text}</span>
    </div>
  );
}

export default LoadingSpinner;
