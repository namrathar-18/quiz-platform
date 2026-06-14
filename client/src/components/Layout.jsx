import { Link } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';

export default function Layout({ children, showNav = true }) {
  const { user, logout } = useAuthStore();

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-900 via-brand-700 to-brand-500">
      {showNav && user && (
        <nav className="bg-white/10 backdrop-blur border-b border-white/20">
          <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
            <Link to="/dashboard" className="text-white font-bold text-xl">
              QuizLive
            </Link>
            <div className="flex items-center gap-4">
              <span className="text-white/80 text-sm">{user.displayName}</span>
              <button
                onClick={logout}
                className="text-sm text-white/90 hover:text-white underline"
              >
                Logout
              </button>
            </div>
          </div>
        </nav>
      )}
      <main className="max-w-6xl mx-auto px-4 py-8">{children}</main>
    </div>
  );
}
