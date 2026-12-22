// Shows a Bootstrap alert. type can be: success, danger, warning, info.
// role="alert" makes screen readers announce the message as soon as it appears.
const ICONS = {
  success: 'bi-check-circle-fill',
  danger: 'bi-exclamation-octagon-fill',
  warning: 'bi-exclamation-triangle-fill',
  info: 'bi-info-circle-fill',
};

function AlertMessage({ type = 'info', message, onClose }) {
  if (!message) return null;

  return (
    <div className={`alert alert-${type} d-flex align-items-start ${onClose ? 'alert-dismissible' : ''}`} role="alert">
      <i className={`bi ${ICONS[type]} me-2 flex-shrink-0`} aria-hidden="true"></i>
      <div>{message}</div>
      {onClose && <button type="button" className="btn-close" aria-label="Close message" onClick={onClose}></button>}
    </div>
  );
}

export default AlertMessage;
