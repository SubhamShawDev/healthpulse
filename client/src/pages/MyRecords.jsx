import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage, getFieldErrors } from '../api/axios';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import FormInput from '../components/FormInput';
import FormModal from '../components/FormModal';
import ConfirmModal from '../components/ConfirmModal';
import EmptyState from '../components/EmptyState';
import { SHARE_TYPES, formatFileSize } from '../utils/care';
import { formatDate } from '../utils/format';
import openDocument from '../utils/openDocument';

const ALLOWED_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_SIZE = 5 * 1024 * 1024;

// Users upload health documents and choose what each doctor can see
function MyRecords() {
  const fileRef = useRef(null);
  const [documents, setDocuments] = useState([]);
  const [shares, setShares] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);

  const [upload, setUpload] = useState({ title: '', description: '', file: null });
  const [uploadErrors, setUploadErrors] = useState({});
  const [uploading, setUploading] = useState(false);
  const [docToDelete, setDocToDelete] = useState(null);

  const [shareDoctor, setShareDoctor] = useState(null); // doctor whose share is being edited
  const [shareForm, setShareForm] = useState({ dataTypes: [], documentIds: [], note: '' });
  const [shareErrors, setShareErrors] = useState({});
  const [toRevoke, setToRevoke] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [docRes, shareRes] = await Promise.all([api.get('/documents'), api.get('/shares')]);
      setDocuments(docRes.data.documents);
      setShares(shareRes.data.shares);
      setDoctors(shareRes.data.doctors);
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleUpload(e) {
    e.preventDefault();
    const errors = {};
    if (!upload.file) errors.file = 'Please choose a PDF, JPG or PNG file.';
    else if (!ALLOWED_TYPES.includes(upload.file.type)) errors.file = 'Only PDF, JPG and PNG files are allowed.';
    else if (upload.file.size > MAX_SIZE) errors.file = 'The file is too large. The maximum size is 5 MB.';
    if (upload.title.trim().length < 2) errors.title = 'Please give the document a title (at least 2 characters).';
    if (upload.description.length > 300) errors.description = 'Description must be 300 characters or fewer.';
    if (Object.keys(errors).length > 0) return setUploadErrors(errors);

    // Files are sent as "multipart/form-data"
    const formData = new FormData();
    formData.append('file', upload.file);
    formData.append('title', upload.title.trim());
    formData.append('description', upload.description.trim());
    setUploading(true);
    try {
      const res = await api.post('/documents', formData);
      setAlert({ type: 'success', message: res.data.message });
      setUpload({ title: '', description: '', file: null });
      setUploadErrors({});
      if (fileRef.current) fileRef.current.value = '';
      load();
    } catch (error) {
      setUploadErrors(getFieldErrors(error));
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setUploading(false);
    }
    return undefined;
  }

  async function confirmDeleteDoc() {
    setBusy(true);
    try {
      const res = await api.delete(`/documents/${docToDelete._id}`);
      setAlert({ type: 'success', message: res.data.message });
      setDocToDelete(null);
      load();
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  async function view(doc) {
    try {
      await openDocument(doc._id);
    } catch (error) {
      setAlert({ type: 'danger', message: error.message });
    }
  }

  function editShare(doctor) {
    const existing = shares.find((s) => s.doctor?._id === doctor._id && s.active);
    setShareForm({
      dataTypes: existing ? existing.dataTypes : [],
      documentIds: existing ? existing.documents.map((d) => d._id) : [],
      note: existing ? existing.note : '',
    });
    setShareErrors({});
    setShareDoctor(doctor);
  }

  function toggleIn(list, value) {
    return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
  }

  async function saveShare(e) {
    e.preventDefault();
    if (shareForm.dataTypes.length === 0 && shareForm.documentIds.length === 0) {
      return setShareErrors({ dataTypes: 'Please choose at least one item to share.' });
    }
    setBusy(true);
    try {
      const res = await api.put(`/shares/${shareDoctor._id}`, shareForm);
      setAlert({ type: 'success', message: res.data.message });
      setShareDoctor(null);
      load();
    } catch (error) {
      setShareErrors(getFieldErrors(error));
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setBusy(false);
    }
    return undefined;
  }

  async function confirmRevoke() {
    setBusy(true);
    try {
      const res = await api.delete(`/shares/${toRevoke._id}`);
      setAlert({ type: 'success', message: res.data.message });
      setToRevoke(null);
      load();
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <LoadingSpinner />;

  return (
    <div>
      <h1 className="h3 fw-bold mb-1">My records</h1>
      <p className="text-secondary">Upload reports and prescriptions, and choose exactly what each of your doctors can see. You can revoke access at any time.</p>
      {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      <div className="row g-4">
        <div className="col-lg-6">
          <div className="card hp-card mb-4">
            <div className="card-body">
              <h2 className="h5 fw-semibold mb-3">Upload a document</h2>
              <form onSubmit={handleUpload} noValidate>
                <div className="mb-3">
                  <label htmlFor="field-file" className="form-label fw-medium">File (PDF, JPG or PNG, max 5 MB)<span className="text-danger ms-1" aria-hidden="true">*</span></label>
                  <input ref={fileRef} id="field-file" type="file" accept=".pdf,.jpg,.jpeg,.png" className={`form-control ${uploadErrors.file ? 'is-invalid' : ''}`}
                    onChange={(e) => { setUpload({ ...upload, file: e.target.files[0] || null }); setUploadErrors({ ...uploadErrors, file: undefined }); }}
                    aria-describedby={uploadErrors.file ? 'file-error' : undefined} />
                  {uploadErrors.file && <div id="file-error" className="invalid-feedback">{uploadErrors.file}</div>}
                </div>
                <FormInput label="Title" name="title" maxLength={100} value={upload.title} placeholder="e.g. Blood test report - Dec 2026"
                  onChange={(e) => { setUpload({ ...upload, title: e.target.value }); setUploadErrors({ ...uploadErrors, title: undefined }); }}
                  error={uploadErrors.title} required />
                <FormInput label="Description (optional)" name="description" as="textarea" rows="2" maxLength={300} value={upload.description}
                  onChange={(e) => setUpload({ ...upload, description: e.target.value })} error={uploadErrors.description} />
                <button type="submit" className="btn btn-primary" disabled={uploading}>
                  {uploading ? <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span> : <i className="bi bi-upload me-2" aria-hidden="true"></i>}
                  Upload
                </button>
              </form>
            </div>
          </div>

          <div className="card hp-card">
            <div className="card-body">
              <h2 className="h5 fw-semibold mb-3">My documents</h2>
              {documents.length === 0 ? (
                <EmptyState icon="bi-file-earmark-medical" title="No documents yet" />
              ) : (
                <ul className="list-group list-group-flush">
                  {documents.map((d) => (
                    <li key={d._id} className="list-group-item px-0 d-flex justify-content-between align-items-start gap-2">
                      <div>
                        <div className="fw-semibold">
                          <i className={`bi ${d.mimeType === 'application/pdf' ? 'bi-file-earmark-pdf text-danger' : 'bi-file-earmark-image text-primary'} me-1`} aria-hidden="true"></i>
                          {d.title}
                        </div>
                        <div className="small text-secondary">{d.originalName} · {formatFileSize(d.size)} · {formatDate(d.createdAt)}</div>
                        {d.description && <div className="small">{d.description}</div>}
                      </div>
                      <div className="btn-group btn-group-sm">
                        <button type="button" className="btn btn-outline-primary" onClick={() => view(d)} aria-label={`Open ${d.title}`}>
                          <i className="bi bi-eye" aria-hidden="true"></i>
                        </button>
                        <button type="button" className="btn btn-outline-danger" onClick={() => setDocToDelete(d)} aria-label={`Delete ${d.title}`}>
                          <i className="bi bi-trash" aria-hidden="true"></i>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="card hp-card">
            <div className="card-body">
              <h2 className="h5 fw-semibold mb-1">Share with my doctors</h2>
              <p className="small text-secondary">You can share with doctors you have booked an appointment with.</p>
              {doctors.length === 0 ? (
                <EmptyState icon="bi-person-badge" title="No doctors yet" text="Book an appointment first, then share your records with that doctor.">
                  <Link to="/doctors" className="btn btn-sm btn-primary">Find a doctor</Link>
                </EmptyState>
              ) : (
                <ul className="list-group list-group-flush">
                  {doctors.map((doc) => {
                    const share = shares.find((s) => s.doctor?._id === doc._id && s.active);
                    return (
                      <li key={doc._id} className="list-group-item px-0">
                        <div className="d-flex justify-content-between align-items-start gap-2">
                          <div>
                            <div className="fw-semibold">Dr. {doc.name}</div>
                            <div className="small text-secondary">{doc.doctorProfile?.specialization}</div>
                            {share ? (
                              <div className="small mt-1">
                                <span className="badge bg-success me-1">Sharing</span>
                                {share.dataTypes.map((t) => t.charAt(0).toUpperCase() + t.slice(1)).join(', ')}
                                {share.documents.length > 0 && `${share.dataTypes.length ? ', ' : ''}${share.documents.length} document(s)`}
                              </div>
                            ) : (
                              <div className="small mt-1"><span className="badge bg-secondary">Not sharing</span></div>
                            )}
                          </div>
                          <div className="d-flex flex-column gap-1">
                            <button type="button" className="btn btn-sm btn-outline-primary" onClick={() => editShare(doc)}>
                              {share ? 'Change' : 'Share'}
                            </button>
                            {share && (
                              <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setToRevoke(doc)}>Revoke</button>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>

      <FormModal show={!!shareDoctor} title={shareDoctor ? `Share with Dr. ${shareDoctor.name}` : ''} onClose={() => setShareDoctor(null)}>
        {shareDoctor && (
          <form onSubmit={saveShare} noValidate>
            <div className="modal-body">
              <fieldset className="mb-3">
                <legend className="fs-6 fw-semibold">Health data</legend>
                {Object.entries(SHARE_TYPES).map(([key, label]) => (
                  <div className="form-check" key={key}>
                    <input className="form-check-input" type="checkbox" id={`share-${key}`} checked={shareForm.dataTypes.includes(key)}
                      onChange={() => { setShareForm({ ...shareForm, dataTypes: toggleIn(shareForm.dataTypes, key) }); setShareErrors({}); }} />
                    <label className="form-check-label" htmlFor={`share-${key}`}>{label}</label>
                  </div>
                ))}
              </fieldset>
              <fieldset className="mb-3">
                <legend className="fs-6 fw-semibold">Documents</legend>
                {documents.length === 0 ? <p className="small text-secondary mb-0">You have not uploaded any documents.</p> : documents.map((d) => (
                  <div className="form-check" key={d._id}>
                    <input className="form-check-input" type="checkbox" id={`share-doc-${d._id}`} checked={shareForm.documentIds.includes(d._id)}
                      onChange={() => { setShareForm({ ...shareForm, documentIds: toggleIn(shareForm.documentIds, d._id) }); setShareErrors({}); }} />
                    <label className="form-check-label" htmlFor={`share-doc-${d._id}`}>{d.title}</label>
                  </div>
                ))}
              </fieldset>
              {shareErrors.dataTypes && <div className="text-danger small mb-2" role="alert">{shareErrors.dataTypes}</div>}
              <FormInput label="Note for the doctor (optional)" name="note" as="textarea" rows="2" maxLength={500} value={shareForm.note}
                onChange={(e) => setShareForm({ ...shareForm, note: e.target.value })} error={shareErrors.note}
                placeholder="e.g. Please look at my blood pressure readings from this week." />
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-outline-secondary" onClick={() => setShareDoctor(null)} disabled={busy}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>Save sharing</button>
            </div>
          </form>
        )}
      </FormModal>

      <ConfirmModal show={!!docToDelete} title="Delete document"
        message={docToDelete ? `Delete "${docToDelete.title}"? It will also stop being shared with your doctors. This cannot be undone.` : ''}
        confirmText="Delete" confirmVariant="danger" onConfirm={confirmDeleteDoc} onCancel={() => setDocToDelete(null)} busy={busy} />
      <ConfirmModal show={!!toRevoke} title="Revoke access"
        message={toRevoke ? `Dr. ${toRevoke.name} will no longer be able to see any of your shared records.` : ''}
        confirmText="Revoke" confirmVariant="danger" onConfirm={confirmRevoke} onCancel={() => setToRevoke(null)} busy={busy} />
    </div>
  );
}

export default MyRecords;
