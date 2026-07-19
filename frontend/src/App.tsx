import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import FeedPage from './pages/FeedPage';
import ContentDetailPage from './pages/ContentDetailPage';
import FileViewerPage from './pages/FileViewerPage';
import DashboardPage from './pages/DashboardPage';
import CreateContentPage from './pages/CreateContentPage';
import SubmissionsPage from './pages/SubmissionsPage';
import TeacherDashboardPage from './pages/TeacherDashboardPage';
import EnrollmentsPage from './pages/EnrollmentsPage';

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex items-center justify-center h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" /></div>;
  return user ? <>{children}</> : <Navigate to="/login" />;
}

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" /> : <LoginPage />} />
      <Route path="/register" element={user ? <Navigate to="/" /> : <RegisterPage />} />
      <Route path="/" element={<PrivateRoute><FeedPage /></PrivateRoute>} />
      <Route path="/dashboard" element={<PrivateRoute><DashboardPage /></PrivateRoute>} />
      <Route path="/content/:id" element={<PrivateRoute><ContentDetailPage /></PrivateRoute>} />
      <Route path="/file/:id" element={<PrivateRoute><FileViewerPage /></PrivateRoute>} />
      <Route path="/create" element={<PrivateRoute><CreateContentPage /></PrivateRoute>} />
      <Route path="/submissions" element={<PrivateRoute><SubmissionsPage /></PrivateRoute>} />
      <Route path="/teacher" element={<PrivateRoute><TeacherDashboardPage /></PrivateRoute>} />
      <Route path="/enrollments" element={<PrivateRoute><EnrollmentsPage /></PrivateRoute>} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
