import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { getErrorMessage, getFieldErrors } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import Pagination from '../components/Pagination';
import FormModal from '../components/FormModal';
import FormInput from '../components/FormInput';
import ConfirmModal from '../components/ConfirmModal';
import { FORUM_CATEGORIES } from '../utils/library';
import { formatDateTime } from '../utils/format';

function AuthorName({ author }) {
  if (!author) return <span>Former member</span>;
  return (
    <span>
      {author.role === 'doctor' ? `Dr. ${author.name}` : author.name}
      {author.role === 'doctor' && <span className="badge bg-info text-dark ms-1">Doctor</span>}
      {author.role === 'admin' && <span className="badge bg-dark ms-1">Moderator</span>}
    </span>
  );
}

// Community discussion forum - list of discussions
export function ForumList() {
  const navigate = useNavigate();
  const [posts, setPosts] = useState([]);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);
  const [newOpen, setNewOpen] = useState(false);
  const [form, setForm] = useState({ title: '', body: '', category: 'General' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/forum', { params: { category, search: appliedSearch, page } });
      setPosts(res.data.posts);
      setPages(res.data.pages);
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, [category, appliedSearch, page]);

  useEffect(() => {
    load();
  }, [load]);

  async function createPost(e) {
    e.preventDefault();
    const newErrors = {};
    if (form.title.trim().length < 5) newErrors.title = 'The title must be at least 5 characters.';
    if (form.body.trim().length < 10) newErrors.body = 'Please write at least 10 characters.';
    if (!form.category) newErrors.category = 'Please choose a category.';
    if (Object.keys(newErrors).length > 0) return setErrors(newErrors);
    setSaving(true);
    try {
      const res = await api.post('/forum', form);
      navigate(`/forum/${res.data.post._id}`);
    } catch (error) {
      setErrors(getFieldErrors(error));
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setSaving(false);
    }
    return undefined;
  }

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 className="h3 fw-bold mb-1">Community forum</h1>
          <p className="text-secondary mb-0">Share experiences and tips with other Healthpulse members. Please be kind and do not share personal medical details.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => { setForm({ title: '', body: '', category: 'General' }); setErrors({}); setNewOpen(true); }}>
          <i className="bi bi-plus-lg me-1" aria-hidden="true"></i>New discussion
        </button>
      </div>
      {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      <form className="row g-2 mb-3" role="search" onSubmit={(e) => { e.preventDefault(); setPage(1); setAppliedSearch(search.trim()); }}>
        <div className="col-md-6">
          <label htmlFor="forum-search" className="visually-hidden">Search discussions</label>
          <div className="input-group">
            <input id="forum-search" type="search" className="form-control" placeholder="Search discussions" value={search} maxLength={100} onChange={(e) => setSearch(e.target.value)} />
            <button type="submit" className="btn btn-outline-primary" aria-label="Search"><i className="bi bi-search" aria-hidden="true"></i></button>
          </div>
        </div>
        <div className="col-md-4">
          <label htmlFor="forum-category" className="visually-hidden">Category</label>
          <select id="forum-category" className="form-select" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
            <option value="">All categories</option>
            {FORUM_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
      </form>

      {loading ? <LoadingSpinner /> : posts.length === 0 ? (
        <div className="card hp-card"><EmptyState icon="bi-chat-square-text" title="No discussions yet" text="Start the first discussion!" /></div>
      ) : (
        <>
          <div className="list-group hp-card mb-3">
            {posts.map((p) => (
              <Link key={p._id} to={`/forum/${p._id}`} className="list-group-item list-group-item-action py-3">
                <div className="d-flex justify-content-between gap-2">
                  <h2 className="h6 fw-bold mb-1">{p.title}</h2>
                  <span className="badge bg-light text-dark border align-self-start">{p.category}</span>
                </div>
                <p className="small text-secondary mb-1">{p.body}</p>
                <div className="small text-secondary">
                  <AuthorName author={p.author} /> · {formatDateTime(p.createdAt)} · <i className="bi bi-chat me-1" aria-hidden="true"></i>{p.replyCount} repl{p.replyCount === 1 ? 'y' : 'ies'}
                </div>
              </Link>
            ))}
          </div>
          <Pagination page={page} pages={pages} onChange={setPage} label="Forum pages" />
        </>
      )}

      <FormModal show={newOpen} title="New discussion" onClose={() => setNewOpen(false)} size="lg">
        <form onSubmit={createPost} noValidate>
          <div className="modal-body">
            <FormInput label="Title" name="title" maxLength={150} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} error={errors.title} required />
            <FormInput label="Category" name="category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} options={FORUM_CATEGORIES} error={errors.category} required />
            <FormInput label="Your message" name="body" as="textarea" rows="6" maxLength={5000} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })}
              error={errors.body} helpText={`${form.body.length}/5000`} required />
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-outline-secondary" onClick={() => setNewOpen(false)} disabled={saving}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>Post discussion</button>
          </div>
        </form>
      </FormModal>
    </div>
  );
}

// One discussion with its replies
export function ForumThread() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [post, setPost] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);
  const [reply, setReply] = useState('');
  const [replyError, setReplyError] = useState('');
  const [toDelete, setToDelete] = useState(null); // { kind: 'post' } or { kind: 'reply', id }

  const load = useCallback(async () => {
    try {
      const res = await api.get(`/forum/${id}`);
      setPost(res.data.post);
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function sendReply(e) {
    e.preventDefault();
    if (reply.trim().length < 2) return setReplyError('Please write a reply.');
    try {
      const res = await api.post(`/forum/${id}/replies`, { body: reply.trim() });
      setAlert({ type: 'success', message: res.data.message });
      setReply('');
      setReplyError('');
      load();
    } catch (error) {
      setReplyError(getFieldErrors(error).body || '');
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    }
    return undefined;
  }

  async function confirmDelete() {
    try {
      if (toDelete.kind === 'post') {
        await api.delete(`/forum/${id}`);
        navigate('/forum');
        return;
      }
      const res = await api.delete(`/forum/${id}/replies/${toDelete.id}`);
      setAlert({ type: 'success', message: res.data.message });
      setToDelete(null);
      load();
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
      setToDelete(null);
    }
  }

  const canDelete = (author) => user.role === 'admin' || (author && author._id === user._id);

  if (loading) return <LoadingSpinner />;
  if (!post) {
    return (
      <div>
        {alert && <AlertMessage type={alert.type} message={alert.message} />}
        <Link to="/forum">Back to the forum</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto" style={{ maxWidth: 860 }}>
      <Link to="/forum" className="d-inline-block mb-3"><i className="bi bi-arrow-left me-1" aria-hidden="true"></i>Forum</Link>
      {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      <article className="card hp-card mb-3">
        <div className="card-body">
          <div className="d-flex justify-content-between gap-2">
            <h1 className="h4 fw-bold">{post.title}</h1>
            {canDelete(post.author) && (
              <button type="button" className="btn btn-sm btn-outline-danger align-self-start" onClick={() => setToDelete({ kind: 'post' })}>
                <i className="bi bi-trash me-1" aria-hidden="true"></i>Delete
              </button>
            )}
          </div>
          <div className="small text-secondary mb-3">
            <span className="badge bg-light text-dark border me-2">{post.category}</span>
            <AuthorName author={post.author} /> · {formatDateTime(post.createdAt)}
          </div>
          <p className="mb-0" style={{ whiteSpace: 'pre-wrap' }}>{post.body}</p>
        </div>
      </article>

      <h2 className="h6 fw-semibold mb-2">{post.replies.length} repl{post.replies.length === 1 ? 'y' : 'ies'}</h2>
      {post.replies.map((r) => (
        <div className="card hp-card mb-2" key={r._id}>
          <div className="card-body py-2">
            <div className="d-flex justify-content-between gap-2">
              <div className="small text-secondary"><AuthorName author={r.author} /> · {formatDateTime(r.createdAt)}</div>
              {canDelete(r.author) && (
                <button type="button" className="btn btn-sm btn-link text-danger p-0" onClick={() => setToDelete({ kind: 'reply', id: r._id })} aria-label="Delete reply">
                  <i className="bi bi-trash" aria-hidden="true"></i>
                </button>
              )}
            </div>
            <p className="mb-0" style={{ whiteSpace: 'pre-wrap' }}>{r.body}</p>
          </div>
        </div>
      ))}

      <form className="card hp-card mt-3" onSubmit={sendReply} noValidate>
        <div className="card-body">
          <FormInput label="Write a reply" name="body" as="textarea" rows="3" maxLength={2000} value={reply}
            onChange={(e) => { setReply(e.target.value); setReplyError(''); }} error={replyError} />
          <button type="submit" className="btn btn-primary btn-sm">Post reply</button>
        </div>
      </form>

      <ConfirmModal show={!!toDelete} title={toDelete?.kind === 'post' ? 'Delete discussion' : 'Delete reply'}
        message={toDelete?.kind === 'post' ? 'Delete this discussion and all of its replies? This cannot be undone.' : 'Delete this reply?'}
        confirmText="Delete" confirmVariant="danger" onConfirm={confirmDelete} onCancel={() => setToDelete(null)} />
    </div>
  );
}
