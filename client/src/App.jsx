import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './stores/authStore';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import DashboardPage from './pages/DashboardPage';
import QuizEditorPage from './pages/QuizEditorPage';
import JoinPage from './pages/JoinPage';
import PlayPage from './pages/PlayPage';
import HostGamePage from './pages/HostGamePage';

function ProtectedRoute({ children }) {
  const token = useAuthStore((s) => s.token);
  return token ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/join" element={<JoinPage />} />
        <Route path="/play" element={<PlayPage />} />
        <Route
          path="/dashboard"
          element={<ProtectedRoute><DashboardPage /></ProtectedRoute>}
        />
        <Route
          path="/quiz/:id"
          element={<ProtectedRoute><QuizEditorPage /></ProtectedRoute>}
        />
        <Route
          path="/host/:sessionId"
          element={<ProtectedRoute><HostGamePage /></ProtectedRoute>}
        />
        <Route path="/" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
