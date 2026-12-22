import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { getErrorMessage, getFieldErrors } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import AlertMessage from '../components/AlertMessage';
import LoadingSpinner from '../components/LoadingSpinner';
import FormInput from '../components/FormInput';
import StarRating from '../components/StarRating';
import { RESOURCE_TYPES, mediaUrl } from '../utils/library';
import { formatDate } from '../utils/format';

// One library resource: the article text or the video / podcast player, plus ratings
function ResourceDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [resource, setResource] = useState(null);
  const [loading, setLoading] = useState(true);
  const [alert, setAlert] = useState(null);
  const [review, setReview] = useState({ rating: 0, comment: '' });
  const [errors, setErrors] = useState({});

  const load = useCallback(async () => {
    try {
      const res = await api.get(`/resources/${id}`);
      setResource(res.data.resource);
      if (res.data.resource.myReview) {
        setReview({ rating: res.data.resource.myReview.rating, comment: res.data.resource.myReview.comment });
      }
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleSave() {
    try {
      const res = resource.saved ? await api.delete(`/reading-list/${id}`) : await api.post(`/reading-list/${id}`);
      setAlert({ type: 'success', message: res.data.message });
      setResource({ ...resource, saved: !resource.saved });
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    }
  }

  async function submitReview(e) {
    e.preventDefault();
    if (!review.rating) return setErrors({ rating: 'Please choose a rating from 1 to 5 stars.' });
    try {
      const res = await api.post(`/resources/${id}/reviews`, review);
      setAlert({ type: 'success', message: res.data.message });
      setErrors({});
      load();
    } catch (error) {
      setErrors(getFieldErrors(error));
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    }
    return undefined;
  }

  async function deleteReview(reviewId) {
    try {
      const res = await api.delete(`/resources/${id}/reviews/${reviewId}`);
      setAlert({ type: 'success', message: res.data.message });
      setReview({ rating: 0, comment: '' });
      load();
    } catch (error) {
      setAlert({ type: 'danger', message: getErrorMessage(error) });
    }
  }

  if (loading) return <LoadingSpinner />;
  if (!resource) {
    return (
      <div>
        {alert && <AlertMessage type={alert.type} message={alert.message} />}
        <Link to="/library">Back to the library</Link>
      </div>
    );
  }

  const type = RESOURCE_TYPES[resource.type];
  const canInteract = user.role !== 'admin';

  return (
    <div className="mx-auto" style={{ maxWidth: 860 }}>
      <Link to="/library" className="d-inline-block mb-3"><i className="bi bi-arrow-left me-1" aria-hidden="true"></i>Library</Link>
      {alert && <AlertMessage type={alert.type} message={alert.message} onClose={() => setAlert(null)} />}

      <article className="card hp-card mb-4">
        <div className="card-body p-4">
          <div className="d-flex flex-wrap justify-content-between gap-2 mb-2">
            <div className="d-flex flex-wrap gap-1">
              <span className="badge bg-primary"><i className={`bi ${type.icon} me-1`} aria-hidden="true"></i>{type.label}</span>
              <Link to={`/library?category=${encodeURIComponent(resource.category)}`} className="badge bg-light text-dark border text-decoration-none">{resource.category}</Link>
            </div>
            {canInteract && (
              <button type="button" className={`btn btn-sm ${resource.saved ? 'btn-warning' : 'btn-outline-primary'}`} onClick={toggleSave} aria-pressed={resource.saved}>
                <i className={`bi ${resource.saved ? 'bi-bookmark-fill' : 'bi-bookmark'} me-1`} aria-hidden="true"></i>
                {resource.saved ? 'Saved' : 'Save to reading list'}
              </button>
            )}
          </div>
          <h1 className="h3 fw-bold">{resource.title}</h1>
          <p className="lead fs-6">{resource.summary}</p>
          <p className="small text-secondary">
            <i className="bi bi-person-check me-1" aria-hidden="true"></i>Source: {resource.source}
            {resource.sourceUrl && <> · <a href={resource.sourceUrl} target="_blank" rel="noopener noreferrer">Original source<span className="visually-hidden"> (opens in a new tab)</span></a></>}
            {resource.durationMinutes && <> · {resource.durationMinutes} min</>}
            {' · '}Updated {formatDate(resource.updatedAt)}
          </p>
          <p className="small"><StarRating value={resource.ratingAverage} /> {resource.ratingCount > 0 ? `${resource.ratingAverage} out of 5 (${resource.ratingCount} rating${resource.ratingCount > 1 ? 's' : ''})` : 'Not rated yet'}</p>

          {resource.type === 'video' && mediaUrl(resource) && (
            // eslint-disable-next-line jsx-a11y/media-has-caption
            <video className="w-100 rounded mb-3" controls preload="metadata" src={mediaUrl(resource)} aria-label={resource.title}></video>
          )}
          {resource.type === 'podcast' && mediaUrl(resource) && (
            // eslint-disable-next-line jsx-a11y/media-has-caption
            <audio className="w-100 mb-3" controls preload="metadata" src={mediaUrl(resource)} aria-label={resource.title}></audio>
          )}
          {resource.content && <div className="hp-article">{resource.content.split(/(?:\r?\n\s*){2,}/).map((para, i) => <p key={i}>{para}</p>)}</div>}

          {resource.topics?.length > 0 && (
            <div className="d-flex flex-wrap gap-1 mt-3">
              {resource.topics.map((t) => <Link key={t} to={`/library?topic=${encodeURIComponent(t)}`} className="hp-tag small text-decoration-none">#{t}</Link>)}
            </div>
          )}
          <p className="small text-secondary mt-3 mb-0">
            <i className="bi bi-info-circle me-1" aria-hidden="true"></i>
            This resource is for general education and is not medical advice. Talk to your doctor about your own situation.
          </p>
        </div>
      </article>

      <section className="card hp-card" aria-labelledby="reviews-heading">
        <div className="card-body">
          <h2 id="reviews-heading" className="h5 fw-semibold mb-3">Ratings and reviews</h2>
          {canInteract && (
            <form className="border rounded p-3 mb-4 bg-light" onSubmit={submitReview} noValidate>
              <h3 className="h6 fw-semibold">{resource.myReview ? 'Your review' : 'Rate this resource'}</h3>
              <StarRating value={review.rating} onChange={(rating) => { setReview({ ...review, rating }); setErrors({}); }} />
              {errors.rating && <div className="text-danger small" role="alert">{errors.rating}</div>}
              <FormInput label="Comment (optional)" name="comment" as="textarea" rows="2" maxLength={500} value={review.comment}
                onChange={(e) => setReview({ ...review, comment: e.target.value })} error={errors.comment} />
              <div className="d-flex gap-2">
                <button type="submit" className="btn btn-primary btn-sm">{resource.myReview ? 'Update review' : 'Submit review'}</button>
                {resource.myReview && (
                  <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => deleteReview(resource.myReview._id)}>Delete my review</button>
                )}
              </div>
            </form>
          )}
          {resource.reviews.length === 0 ? <p className="text-secondary mb-0">No reviews yet.</p> : (
            <ul className="list-unstyled mb-0">
              {resource.reviews.map((r) => (
                <li key={r._id} className="border-bottom pb-2 mb-2 d-flex justify-content-between gap-2">
                  <div>
                    <StarRating value={r.rating} /> <span className="fw-semibold ms-1">{r.user?.name || 'Former user'}</span>
                    <span className="small text-secondary ms-2">{formatDate(r.updatedAt)}</span>
                    {r.comment && <p className="mb-0 small">{r.comment}</p>}
                  </div>
                  {user.role === 'admin' && (
                    <button type="button" className="btn btn-sm btn-outline-danger align-self-start" onClick={() => deleteReview(r._id)}
                      aria-label={`Delete review by ${r.user?.name || 'former user'}`}>
                      <i className="bi bi-trash" aria-hidden="true"></i>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

export default ResourceDetail;
