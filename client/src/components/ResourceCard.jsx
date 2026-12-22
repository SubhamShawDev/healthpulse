import { Link } from 'react-router-dom';
import StarRating from './StarRating';
import { RESOURCE_TYPES } from '../utils/library';

// One library item in a grid, with a "save to reading list" button
function ResourceCard({ resource, onToggleSave, extra }) {
  const type = RESOURCE_TYPES[resource.type];
  return (
    <div className="card hp-card h-100">
      <div className="card-body d-flex flex-column">
        <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
          <div className="d-flex flex-wrap gap-1">
            <span className="badge bg-primary"><i className={`bi ${type.icon} me-1`} aria-hidden="true"></i>{type.label}</span>
            <span className="badge bg-light text-dark border">{resource.category}</span>
          </div>
          {onToggleSave && (
            <button type="button" className={`btn btn-sm ${resource.saved ? 'btn-warning' : 'btn-outline-secondary'}`}
              onClick={() => onToggleSave(resource)} aria-pressed={resource.saved}
              aria-label={resource.saved ? `Remove "${resource.title}" from reading list` : `Save "${resource.title}" to reading list`}>
              <i className={`bi ${resource.saved ? 'bi-bookmark-fill' : 'bi-bookmark'}`} aria-hidden="true"></i>
            </button>
          )}
        </div>
        <h3 className="h6 fw-bold"><Link to={`/library/${resource._id}`} className="text-decoration-none">{resource.title}</Link></h3>
        <p className="small text-secondary mb-2">{resource.summary}</p>
        <div className="small text-secondary mb-2">
          <i className="bi bi-person-check me-1" aria-hidden="true"></i>{resource.source}
          {resource.durationMinutes && <> · {resource.durationMinutes} min</>}
        </div>
        <div className="small mt-auto">
          <StarRating value={resource.ratingAverage} /> {resource.ratingCount > 0 ? `${resource.ratingAverage} (${resource.ratingCount})` : 'Not rated yet'}
        </div>
        {resource.topics?.length > 0 && (
          <div className="mt-2 d-flex flex-wrap gap-1">
            {resource.topics.slice(0, 4).map((t) => <span key={t} className="hp-tag small">#{t}</span>)}
          </div>
        )}
        {extra}
      </div>
    </div>
  );
}

export default ResourceCard;
