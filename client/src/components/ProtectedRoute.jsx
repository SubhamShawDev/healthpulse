import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from './LoadingSpinner';

// Wrap a page with <ProtectedRoute> to require login.
// Pass roles={['admin']} to also require a specific role.
function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <LoadingSpinner text="Checking your login..." />;

  if (!user) {
    // Remember where the user wanted to go, so we can send them back after login
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/" replace state={{ denied: true }} />;
  }

  return children;
}

export default ProtectedRoute;
