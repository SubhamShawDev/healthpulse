import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage, getFieldErrors } from '../api/axios';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import Pagination from '../components/Pagination';
import FormModal from '../components/FormModal';
import FormInput from '../components/FormInput';
import ConfirmModal from '../components/ConfirmModal';
import { LIBRARY_CATEGORIES, RESOURCE_TYPES } from '../utils/library';
import { formatDate } from '../utils/format';
import { formatFileSize } from '../utils/care';

const emptyForm = { title: '', type: 'article', category: '', summary: '', content: '', source: '', sourceUrl: '', topics: '', durationMinutes: '' };
const MEDIA_TYPES = {
  video: { accept: 'video/mp4,video/webm', label: 'Video file (MP4 or WebM, max 50 MB)' },
  podcast: { accept: 'audio/mpeg,audio/wav,audio/ogg,.mp3,.wav,.ogg', label: 'Audio file (MP3, WAV or OGG, max 50 MB)' },
};

// Admin page to add, edit and delete library resources
function AdminLibrary() {
  const fileRef = useRef(null);
  const [resources, setResources] = useState([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [search, setSearch] = useState('');
  const [applied, setApplied] = useState('');
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [toDelete, setToDelete] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/resources', { params: { search: applied, page } });
      setResources(res.data.resources);
      setPages(res.data.pages);
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, [applied, page]);

  useEffect(() => {
    load();
  }, [load]);

  async function openForm(resource) {
    setErrors({});
    setFile(null);
    setProgress(0);
    if (resource) {
      // The list does not include the article text, so load the full resource
      try {
        const res = await api.get(`/resources/${resource._id}`);
        const r = res.data.resource;
        setForm({
          title: r.title, type: r.type, category: r.category, summary: r.summary, content: r.content || '', source: r.source,
          sourceUrl: r.sourceUrl || '', topics: (r.topics || []).join(', '), durationMinutes: r.durationMinutes ?? '',
        });
        setEditing(r);
      } catch (error) {
        setAlert({ type: 'danger', message: getErrorMessage(error) });
        return;
      }
    } else {
      setForm(emptyForm);
      setEditing(null);
    }
    setFormOpen(true);
  }

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: undefined });
  }

  function validate() {
    const e = {};
    if (form.title.trim().length < 3) e.title = 'Title must be at least 3 characters.';
    if (!form.category) e.category = 'Please choose a category.';
    if (form.summary.trim().length < 20) e.summary = 'Please write a clear description (at least 20 characters).';
    if (form.source.trim().length < 2) e.source = 'Please say who wrote or produced this resource.';
    if (form.sourceUrl && !/^https?:\/\/\S+$/i.test(form.sourceUrl.trim())) e.sourceUrl = 'Please enter a valid web address starting with http:// or https://.';
    if (form.type === 'article' && form.content.trim().length < 100) e.content = 'Articles need at least 100 characters of text.';
    if (form.durationMinutes !== '' && (!Number.isInteger(Number(form.durationMinutes)) || Number(form.durationMinutes) < 1 || Number(form.durationMinutes) > 600)) {
      e.durationMinutes = 'Duration must be a whole number from 1 to 600 minutes.';
    }
    if (form.type !== 'article') {
      const hasExisting = editing?.media?.mimeType?.startsWith(form.type === 'video' ? 'video/' : 'audio/');
      if (!file && !hasExisting) e.file = `Please upload the ${form.type === 'video' ? 'video' : 'audio'} file.`;
      else if (file && file.size > 50 * 1024 * 1024) e.file = 'The file is too large. The maximum size is 50 MB.';
    }
    return e;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const newErrors = validate();
    if (Object.keys(newErrors).length > 0) return setErrors(newErrors);

    const data = new FormData();
    Object.entries(form).forEach(([key, value]) => data.append(key, value));
    if (file && form.type !== 'article') data.append('file', file);
    setSaving(true);
    try {
      const options = { onUploadProgress: (ev) => ev.total && setProgress(Math.round((ev.loaded / ev.total) * 100)) };
      const res = editing ? await api.put(`/admin/resources/${editing._id}`, data, options) : await api.post('/admin/resources', data, options);
      setAlert({ type: 'success', message: res.data.message });
      setFormOpen(false);
      load();
    } catch (error) {
      setErrors(getFieldErrors(error));
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setSaving(false);
    }
    return undefined;
  }

  async function confirmDelete() {
    try {
      const res = await api.delete(`/admin/resources/${toDelete._id}`);
      setAlert({ type: 'success', message: res.data.message });
      setToDelete(null);
      load();
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    }
  }

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 className="h3 fw-bold mb-1">Manage library</h1>
          <p className="text-secondary mb-0">Add accurate, clearly described health resources. Always name the source.</p>
        </div>
        <div className="d-flex gap-2">
          <Link to="/library" className="btn btn-outline-primary">View library</Link>
          <button type="button" className="btn btn-primary" onClick={() => openForm(null)}><i className="bi bi-plus-lg me-1" aria-hidden="true"></i>Add resource</button>
        </div>
      </div>
      {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      <form className="mb-3" style={{ maxWidth: 420 }} role="search" onSubmit={(e) => { e.preventDefault(); setPage(1); setApplied(search.trim()); }}>
        <label htmlFor="admin-res-search" className="visually-hidden">Search resources</label>
        <div className="input-group">
          <input id="admin-res-search" type="search" className="form-control" placeholder="Search resources" value={search} onChange={(e) => setSearch(e.target.value)} />
          <button type="submit" className="btn btn-outline-primary" aria-label="Search"><i className="bi bi-search" aria-hidden="true"></i></button>
        </div>
      </form>

      <div className="card hp-card">
        {loading ? <LoadingSpinner /> : resources.length === 0 ? (
          <EmptyState icon="bi-book" title="No resources" text="Add the first article, video or podcast." />
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead>
                <tr><th scope="col">Title</th><th scope="col">Type</th><th scope="col">Category</th><th scope="col">Rating</th><th scope="col">Updated</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr>
              </thead>
              <tbody>
                {resources.map((r) => (
                  <tr key={r._id}>
                    <td><Link to={`/library/${r._id}`}>{r.title}</Link><div className="small text-secondary">{r.source}</div></td>
                    <td>{RESOURCE_TYPES[r.type].label}</td>
                    <td>{r.category}</td>
                    <td>{r.ratingCount ? `${r.ratingAverage} (${r.ratingCount})` : '-'}</td>
                    <td className="small">{formatDate(r.updatedAt)}</td>
                    <td className="text-end text-nowrap">
                      <button type="button" className="btn btn-sm btn-outline-primary me-1" onClick={() => openForm(r)} aria-label={`Edit ${r.title}`}><i className="bi bi-pencil" aria-hidden="true"></i></button>
                      <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => setToDelete(r)} aria-label={`Delete ${r.title}`}><i className="bi bi-trash" aria-hidden="true"></i></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <div className="mt-3"><Pagination page={page} pages={pages} onChange={setPage} label="Resource pages" /></div>

      <FormModal show={formOpen} title={editing ? 'Edit resource' : 'Add resource'} onClose={() => setFormOpen(false)} size="lg">
        <form onSubmit={handleSubmit} noValidate>
          <div className="modal-body">
            <FormInput label="Title" name="title" maxLength={150} value={form.title} onChange={handleChange} error={errors.title} required />
            <div className="row">
              <div className="col-md-6">
                <FormInput label="Type" name="type" value={form.type} onChange={(e) => { handleChange(e); setFile(null); }} error={errors.type}
                  options={Object.entries(RESOURCE_TYPES).map(([k, t]) => ({ value: k, label: t.label }))} required />
              </div>
              <div className="col-md-6">
                <FormInput label="Category" name="category" value={form.category} onChange={handleChange} error={errors.category} options={LIBRARY_CATEGORIES} required />
              </div>
            </div>
            <FormInput label="Short description" name="summary" as="textarea" rows="2" maxLength={500} value={form.summary} onChange={handleChange}
              error={errors.summary} helpText="Shown in search results. Describe clearly and accurately what the resource covers." required />
            {form.type === 'article' ? (
              <FormInput label="Article text" name="content" as="textarea" rows="10" maxLength={20000} value={form.content} onChange={handleChange}
                error={errors.content} helpText="Leave an empty line between paragraphs." required />
            ) : (
              <>
                <div className="mb-3">
                  <label htmlFor="field-file" className="form-label fw-medium">{MEDIA_TYPES[form.type].label}<span className="text-danger ms-1" aria-hidden="true">*</span></label>
                  <input ref={fileRef} id="field-file" type="file" accept={MEDIA_TYPES[form.type].accept} className={`form-control ${errors.file ? 'is-invalid' : ''}`}
                    onChange={(e) => { setFile(e.target.files[0] || null); setErrors({ ...errors, file: undefined }); }} />
                  {editing?.media?.originalName && !file && <div className="form-text">Current file: {editing.media.originalName} ({formatFileSize(editing.media.size)}). Choose a new file to replace it.</div>}
                  {errors.file && <div className="invalid-feedback">{errors.file}</div>}
                </div>
                <FormInput label="Description or transcript (optional)" name="content" as="textarea" rows="4" maxLength={20000} value={form.content} onChange={handleChange} error={errors.content} />
              </>
            )}
            <div className="row">
              <div className="col-md-6">
                <FormInput label="Source / author" name="source" maxLength={150} value={form.source} onChange={handleChange} error={errors.source}
                  placeholder="e.g. Healthpulse team, reviewed by Dr. A. Rao" required />
              </div>
              <div className="col-md-6">
                <FormInput label="Source web address (optional)" name="sourceUrl" type="url" maxLength={300} value={form.sourceUrl} onChange={handleChange} error={errors.sourceUrl} />
              </div>
            </div>
            <div className="row">
              <div className="col-md-8">
                <FormInput label="Topics (comma separated, optional)" name="topics" value={form.topics} onChange={handleChange} error={errors.topics} placeholder="e.g. salt, blood pressure, diet" />
              </div>
              <div className="col-md-4">
                <FormInput label="Duration in minutes (optional)" name="durationMinutes" type="number" min="1" max="600" value={form.durationMinutes} onChange={handleChange} error={errors.durationMinutes} />
              </div>
            </div>
            {saving && progress > 0 && (
              <div className="progress" role="progressbar" aria-label="Upload progress" aria-valuenow={progress} aria-valuemin="0" aria-valuemax="100">
                <div className="progress-bar" style={{ width: `${progress}%` }}>{progress}%</div>
              </div>
            )}
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-outline-secondary" onClick={() => setFormOpen(false)} disabled={saving}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span>}{editing ? 'Save changes' : 'Add resource'}
            </button>
          </div>
        </form>
      </FormModal>

      <ConfirmModal show={!!toDelete} title="Delete resource"
        message={toDelete ? `Delete "${toDelete.title}"? It will also be removed from every reading list. This cannot be undone.` : ''}
        confirmText="Delete" confirmVariant="danger" onConfirm={confirmDelete} onCancel={() => setToDelete(null)} />
    </div>
  );
}

export default AdminLibrary;
