import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import Pagination from '../components/Pagination';
import FormModal from '../components/FormModal';
import ResourceCard from '../components/ResourceCard';
import { LIBRARY_CATEGORIES, RESOURCE_TYPES } from '../utils/library';

// Searchable health library: articles, videos and podcasts
function Library() {
  const { user, updateUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const canSave = user.role !== 'admin';

  // The filters live in the address bar, so links like /library?category=Nutrition work
  const applied = {
    search: searchParams.get('search') || '',
    category: searchParams.get('category') || '',
    type: searchParams.get('type') || '',
    topic: searchParams.get('topic') || '',
    sort: searchParams.get('sort') || 'newest',
  };
  const page = Number(searchParams.get('page')) || 1;

  const [searchText, setSearchText] = useState(applied.search);
  const [resources, setResources] = useState([]);
  const [topics, setTopics] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [recommended, setRecommended] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);
  const [interestsOpen, setInterestsOpen] = useState(false);
  const [interests, setInterests] = useState(user.interests || []);

  const query = searchParams.toString();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = Object.fromEntries(new URLSearchParams(query));
      const res = await api.get('/resources', { params });
      setResources(res.data.resources);
      setTopics(res.data.topics);
      setTotal(res.data.total);
      setPages(res.data.pages);
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, [query]);

  const loadRecommended = useCallback(async () => {
    try {
      const res = await api.get('/resources/recommended');
      setRecommended(res.data);
    } catch {
      setRecommended(null);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (canSave) loadRecommended();
  }, [canSave, loadRecommended]);

  function setFilter(changes) {
    const next = { ...applied, ...changes };
    const params = {};
    Object.entries(next).forEach(([key, value]) => {
      if (value && !(key === 'sort' && value === 'newest')) params[key] = value;
    });
    setSearchParams(params); // going back to page 1
  }

  function handleSearch(e) {
    e.preventDefault();
    setFilter({ search: searchText.trim() });
  }

  async function toggleSave(resource) {
    try {
      const res = resource.saved
        ? await api.delete(`/reading-list/${resource._id}`)
        : await api.post(`/reading-list/${resource._id}`);
      setAlert({ type: 'success', message: res.data.message });
      const flip = (list) => list.map((r) => (r._id === resource._id ? { ...r, saved: !r.saved } : r));
      setResources(flip);
      setRecommended((rec) => (rec ? { ...rec, resources: flip(rec.resources) } : rec));
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    }
  }

  async function saveInterests() {
    try {
      const res = await api.put('/resources/interests', { interests });
      updateUser(res.data.user);
      setAlert({ type: 'success', message: res.data.message });
      setInterestsOpen(false);
      loadRecommended();
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    }
  }

  const hasFilters = applied.search || applied.category || applied.type || applied.topic;

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 className="h3 fw-bold mb-1">Health library</h1>
          <p className="text-secondary mb-0">Articles, videos and podcasts reviewed by the Healthpulse team.</p>
        </div>
        <div className="d-flex gap-2">
          {canSave && (
            <>
              <Link to="/reading-list" className="btn btn-outline-primary"><i className="bi bi-bookmarks me-1" aria-hidden="true"></i>My reading list</Link>
              <button type="button" className="btn btn-outline-secondary" onClick={() => { setInterests(user.interests || []); setInterestsOpen(true); }}>
                <i className="bi bi-sliders me-1" aria-hidden="true"></i>My interests
              </button>
            </>
          )}
          {user.role === 'admin' && <Link to="/admin/library" className="btn btn-primary">Manage library</Link>}
        </div>
      </div>

      {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      <div className="card hp-card mb-4">
        <div className="card-body">
          <form className="row g-2 align-items-end" onSubmit={handleSearch} role="search">
            <div className="col-lg-5">
              <label htmlFor="library-search" className="form-label small mb-1">Search by keyword</label>
              <div className="input-group">
                <input id="library-search" type="search" className="form-control" value={searchText} maxLength={100}
                  onChange={(e) => setSearchText(e.target.value)} placeholder="e.g. blood pressure, sleep, protein" />
                <button type="submit" className="btn btn-primary" aria-label="Search"><i className="bi bi-search" aria-hidden="true"></i></button>
              </div>
            </div>
            <div className="col-sm-4 col-lg-2">
              <label htmlFor="library-category" className="form-label small mb-1">Category</label>
              <select id="library-category" className="form-select" value={applied.category} onChange={(e) => setFilter({ category: e.target.value })}>
                <option value="">All</option>
                {LIBRARY_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="col-sm-4 col-lg-2">
              <label htmlFor="library-type" className="form-label small mb-1">Type</label>
              <select id="library-type" className="form-select" value={applied.type} onChange={(e) => setFilter({ type: e.target.value })}>
                <option value="">All</option>
                {Object.entries(RESOURCE_TYPES).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}
              </select>
            </div>
            <div className="col-sm-4 col-lg-2">
              <label htmlFor="library-sort" className="form-label small mb-1">Sort by</label>
              <select id="library-sort" className="form-select" value={applied.sort} onChange={(e) => setFilter({ sort: e.target.value })}>
                <option value="newest">Newest</option>
                <option value="rating">Highest rated</option>
                <option value="title">Title A-Z</option>
              </select>
            </div>
            <div className="col-lg-1 d-grid">
              <button type="button" className="btn btn-outline-secondary" onClick={() => { setSearchText(''); setSearchParams({}); }} disabled={!hasFilters}>Clear</button>
            </div>
          </form>
          {topics.length > 0 && (
            <div className="mt-3 d-flex flex-wrap gap-1 align-items-center">
              <span className="small text-secondary me-1">Topics:</span>
              {topics.slice(0, 25).map((t) => (
                <button key={t} type="button" className={`btn btn-sm rounded-pill ${applied.topic === t ? 'btn-primary' : 'btn-outline-secondary'}`}
                  onClick={() => setFilter({ topic: applied.topic === t ? '' : t })} aria-pressed={applied.topic === t}>
                  #{t}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {canSave && !hasFilters && page === 1 && recommended?.resources?.length > 0 && (
        <section className="mb-4" aria-labelledby="recommended-heading">
          <h2 id="recommended-heading" className="h5 fw-semibold mb-1">Recommended for you</h2>
          <p className="small text-secondary">{recommended.reason}</p>
          <div className="row g-3">
            {recommended.resources.map((r) => (
              <div className="col-md-6 col-xl-4" key={r._id}><ResourceCard resource={r} onToggleSave={toggleSave} /></div>
            ))}
          </div>
        </section>
      )}

      <h2 className="h5 fw-semibold mb-3">{hasFilters ? `${total} result(s)` : 'All resources'}</h2>
      {loading ? (
        <LoadingSpinner />
      ) : resources.length === 0 ? (
        <div className="card hp-card">
          <EmptyState icon="bi-book" title={hasFilters ? 'No resources match your search' : 'The library is empty'}
            text={hasFilters ? 'Try other keywords or remove a filter.' : 'The admin has not added any resources yet.'} />
        </div>
      ) : (
        <>
          <div className="row g-3 mb-3">
            {resources.map((r) => (
              <div className="col-md-6 col-xl-4" key={r._id}>
                <ResourceCard resource={r} onToggleSave={canSave ? toggleSave : null} />
              </div>
            ))}
          </div>
          <Pagination page={page} pages={pages} label="Library pages"
            onChange={(p) => { const params = Object.fromEntries(new URLSearchParams(query)); params.page = p; setSearchParams(params); }} />
        </>
      )}

      <FormModal show={interestsOpen} title="My interests" onClose={() => setInterestsOpen(false)}>
        <div className="modal-body">
          <p className="small text-secondary">Choose the topics you are interested in. We use them, together with your health profile, to recommend resources.</p>
          {LIBRARY_CATEGORIES.map((c) => (
            <div className="form-check" key={c}>
              <input className="form-check-input" type="checkbox" id={`interest-${c}`} checked={interests.includes(c)}
                onChange={() => setInterests(interests.includes(c) ? interests.filter((i) => i !== c) : [...interests, c])} />
              <label className="form-check-label" htmlFor={`interest-${c}`}>{c}</label>
            </div>
          ))}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-outline-secondary" onClick={() => setInterestsOpen(false)}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={saveInterests}>Save interests</button>
        </div>
      </FormModal>
    </div>
  );
}

export default Library;
