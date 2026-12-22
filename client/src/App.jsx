import { Routes, Route } from 'react-router-dom';
import AppNavbar from './components/AppNavbar';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Profile from './pages/Profile';
import AdminUsers from './pages/AdminUsers';
import Fitness from './pages/Fitness';
import Goals from './pages/Goals';
import Friends from './pages/Friends';
import FriendActivity from './pages/FriendActivity';
import Vitals from './pages/Vitals';
import Notifications from './pages/Notifications';
import Recommendations from './pages/Recommendations';
import NotFound from './pages/NotFound';

function App() {
  return (
    <>
      <a href="#main-content" className="hp-skip-link">
        Skip to main content
      </a>
      <AppNavbar />

      <main id="main-content" className="container py-4" tabIndex="-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute roles={['admin']}>
                <AdminUsers />
              </ProtectedRoute>
            }
          />
          <Route
            path="/fitness"
            element={
              <ProtectedRoute roles={['user']}>
                <Fitness />
              </ProtectedRoute>
            }
          />
          <Route
            path="/goals"
            element={
              <ProtectedRoute roles={['user']}>
                <Goals />
              </ProtectedRoute>
            }
          />
          <Route
            path="/friends"
            element={
              <ProtectedRoute roles={['user']}>
                <Friends />
              </ProtectedRoute>
            }
          />
          <Route
            path="/friends/:friendId"
            element={
              <ProtectedRoute roles={['user']}>
                <FriendActivity />
              </ProtectedRoute>
            }
          />
          <Route
            path="/vitals"
            element={
              <ProtectedRoute roles={['user']}>
                <Vitals />
              </ProtectedRoute>
            }
          />
          <Route
            path="/recommendations"
            element={
              <ProtectedRoute roles={['user']}>
                <Recommendations />
              </ProtectedRoute>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedRoute>
                <Notifications />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>

      <footer className="hp-footer text-center py-3 border-top bg-white">
        &copy; {new Date().getFullYear()} Healthpulse. Healthpulse does not replace professional medical advice.
      </footer>
    </>
  );
}

export default App;
