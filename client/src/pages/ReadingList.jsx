import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../api/axios';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import ResourceCard from '../components/ResourceCard';
import { formatDate } from '../utils/format';

// The user's personal reading list (saved library resources)
function ReadingList() {
  const [items, setItems] = useState([]);
  const [show, setShow] = useState('all'); // all | toRead | finished
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/reading-list');
      setItems(res.data.items);
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function remove(item) {
    try {
      const res = await api.delete(`/reading-list/${item._id}`);
      setAlert({ type: 'success', message: res.data.message });
      setItems((list) => list.filter((i) => i._id !== item._id));
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    }
  }

  async function toggleFinished(item) {
    try {
      const res = await api.patch(`/reading-list/${item._id}`, { completed: !item.completed });
      setAlert({ type: 'success', message: res.data.message });
      setItems((list) => list.map((i) => (i._id === item._id ? { ...i, completed: !i.completed } : i)));
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    }
  }

  const visible = items.filter((i) => (show === 'all' ? true : show === 'finished' ? i.completed : !i.completed));
  const finishedCount = items.filter((i) => i.completed).length;

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h1 className="h3 fw-bold mb-1">My reading list</h1>
          <p className="text-secondary mb-0">{items.length} saved · {finishedCount} finished</p>
        </div>
        <Link to="/library" className="btn btn-outline-primary"><i className="bi bi-book me-1" aria-hidden="true"></i>Browse the library</Link>
      </div>
      {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      <ul className="nav nav-pills mb-3" role="tablist">
        {[['all', 'All'], ['toRead', 'To read'], ['finished', 'Finished']].map(([key, label]) => (
          <li className="nav-item" key={key} role="presentation">
            <button type="button" role="tab" aria-selected={show === key} className={`nav-link ${show === key ? 'active' : ''}`} onClick={() => setShow(key)}>{label}</button>
          </li>
        ))}
      </ul>

      {loading ? <LoadingSpinner /> : visible.length === 0 ? (
        <div className="card hp-card">
          <EmptyState icon="bi-bookmarks" title="Nothing here yet" text="Use the bookmark button in the library to save resources for later.">
            <Link to="/library" className="btn btn-primary btn-sm">Go to the library</Link>
          </EmptyState>
        </div>
      ) : (
        <div className="row g-3">
          {visible.map((item) => (
            <div className="col-md-6 col-xl-4" key={item._id}>
              <ResourceCard resource={item} extra={(
                <div className="border-top mt-3 pt-2 d-flex flex-wrap justify-content-between align-items-center gap-2">
                  <span className="small text-secondary">Saved {formatDate(item.addedAt)}</span>
                  <div className="d-flex gap-1">
                    <button type="button" className={`btn btn-sm ${item.completed ? 'btn-success' : 'btn-outline-success'}`} onClick={() => toggleFinished(item)} aria-pressed={item.completed}>
                      <i className="bi bi-check2 me-1" aria-hidden="true"></i>{item.completed ? 'Finished' : 'Mark finished'}
                    </button>
                    <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => remove(item)} aria-label={`Remove "${item.title}" from reading list`}>
                      <i className="bi bi-trash" aria-hidden="true"></i>
                    </button>
                  </div>
                </div>
              )} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default ReadingList;
