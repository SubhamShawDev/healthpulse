import { useEffect, useRef } from 'react';

// A reusable dialog for forms (Add workout, New goal, ...). React decides when it is shown.
// - Escape key or the X button calls onClose
// - Focus moves into the dialog when it opens, for keyboard and screen-reader users
function FormModal({ show, title, onClose, children, size = '' }) {
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!show) return undefined;
    // Focus the first form field (or the dialog itself)
    const firstField = dialogRef.current?.querySelector('input, select, textarea, button:not(.btn-close)');
    (firstField || dialogRef.current)?.focus();

    function handleKey(e) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden'; // stop the page behind from scrolling
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [show, onClose]);

  if (!show) return null;

  return (
    <>
      <div className="hp-modal-backdrop"></div>
      <div className="modal d-block" role="dialog" aria-modal="true" aria-labelledby="form-modal-title" onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}>
        <div className={`modal-dialog modal-dialog-centered modal-dialog-scrollable ${size}`}>
          <div className="modal-content" ref={dialogRef} tabIndex="-1">
            <div className="modal-header">
              <h2 className="modal-title fs-5" id="form-modal-title">
                {title}
              </h2>
              <button type="button" className="btn-close" aria-label="Close" onClick={onClose}></button>
            </div>
            {children}
          </div>
        </div>
      </div>
    </>
  );
}

export default FormModal;
