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
import Doctors from './pages/Doctors';
import DoctorDetail from './pages/DoctorDetail';
import Appointments from './pages/Appointments';
import DoctorSlots from './pages/DoctorSlots';
import Messages from './pages/Messages';
import VideoCall from './pages/VideoCall';
import MyRecords from './pages/MyRecords';
import { DoctorPatientList, PatientRecords } from './pages/DoctorPatients';
import Library from './pages/Library';
import ResourceDetail from './pages/ResourceDetail';
import ReadingList from './pages/ReadingList';
import { ForumList, ForumThread } from './pages/Forum';
import AdminLibrary from './pages/AdminLibrary';
import Dashboard from './pages/Dashboard';
import NotFound from './pages/NotFound';

// Every protected page, with the roles that may open it (empty list = any logged-in role).
// Keeping them in one list makes it easy to see who can open what.
const PROTECTED_ROUTES = [
  { path: '/profile', element: <Profile />, roles: [] },
  { path: '/notifications', element: <Notifications />, roles: [] },
  // Admin
  { path: '/admin/users', element: <AdminUsers />, roles: ['admin'] },
  // Story 2
  { path: '/fitness', element: <Fitness />, roles: ['user'] },
  { path: '/goals', element: <Goals />, roles: ['user'] },
  { path: '/friends', element: <Friends />, roles: ['user'] },
  { path: '/friends/:friendId', element: <FriendActivity />, roles: ['user'] },
  // Story 3
  { path: '/vitals', element: <Vitals />, roles: ['user'] },
  // Story 4
  { path: '/recommendations', element: <Recommendations />, roles: ['user'] },
  // Story 5 - users
  { path: '/doctors', element: <Doctors />, roles: ['user'] },
  { path: '/doctors/:id', element: <DoctorDetail />, roles: ['user'] },
  { path: '/records', element: <MyRecords />, roles: ['user'] },
  // Story 5 - users and doctors
  { path: '/appointments', element: <Appointments />, roles: ['user', 'doctor'] },
  { path: '/messages', element: <Messages />, roles: ['user', 'doctor'] },
  { path: '/messages/:personId', element: <Messages />, roles: ['user', 'doctor'] },
  { path: '/call/:appointmentId', element: <VideoCall />, roles: ['user', 'doctor'] },
  // Story 5 - doctors
  { path: '/doctor/slots', element: <DoctorSlots />, roles: ['doctor'] },
  { path: '/doctor/patients', element: <DoctorPatientList />, roles: ['doctor'] },
  { path: '/doctor/patients/:userId', element: <PatientRecords />, roles: ['doctor'] },
  // Story 6 - library and forum (everyone can read; the admin manages)
  { path: '/library', element: <Library />, roles: [] },
  { path: '/library/:id', element: <ResourceDetail />, roles: [] },
  { path: '/reading-list', element: <ReadingList />, roles: ['user', 'doctor'] },
  { path: '/forum', element: <ForumList />, roles: [] },
  { path: '/forum/:id', element: <ForumThread />, roles: [] },
  { path: '/admin/library', element: <AdminLibrary />, roles: ['admin'] },
  // Story 7 - personal dashboard
  { path: '/dashboard', element: <Dashboard />, roles: ['user'] },
];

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
          {PROTECTED_ROUTES.map((route) => (
            <Route
              key={route.path}
              path={route.path}
              element={
                <ProtectedRoute roles={route.roles.length ? route.roles : undefined}>{route.element}</ProtectedRoute>
              }
            />
          ))}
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
