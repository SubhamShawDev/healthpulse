import { Link } from 'react-router-dom';

function NotFound() {
  return (
    <div className="text-center py-5">
      <i className="bi bi-signpost-split text-primary" style={{ fontSize: '4rem' }} aria-hidden="true"></i>
      <h1 className="h3 fw-bold mt-3">Page not found</h1>
      <p className="text-secondary">The page you are looking for does not exist or has been moved.</p>
      <Link to="/" className="btn btn-primary">
        Back to home
      </Link>
    </div>
  );
}

export default NotFound;
