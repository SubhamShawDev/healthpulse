import { useEffect, useRef } from 'react';

// A simple confirmation dialog controlled by React state (no Bootstrap JavaScript needed).
// Escape key or Cancel closes it; focus moves to the Cancel button when it opens.
function ConfirmModal({ show, title, message, confirmText = 'Confirm', confirmVariant = 'danger', onConfirm, onCancel, busy }) {
  const cancelRef = useRef(null);

  useEffect(() => {
    if (!show) return undefined;
    cancelRef.current?.focus();
    function handleKey(e) {
      if (e.key === 'Escape') onCancel();
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [show, onCancel]);

  if (!show) return null;

  return (
    <>
      <div className="hp-modal-backdrop" onClick={onCancel}></div>
      <div className="modal d-block" role="dialog" aria-modal="true" aria-labelledby="confirm-modal-title">
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title fs-5" id="confirm-modal-title">
                {title}
              </h2>
              <button type="button" className="btn-close" aria-label="Close" onClick={onCancel}></button>
            </div>
            <div className="modal-body">{message}</div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline-secondary" ref={cancelRef} onClick={onCancel} disabled={busy}>
                Cancel
              </button>
              <button type="button" className={`btn btn-${confirmVariant}`} onClick={onConfirm} disabled={busy}>
                {busy && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>}
                {confirmText}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

export default ConfirmModal;
