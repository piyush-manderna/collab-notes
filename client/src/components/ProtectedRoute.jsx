import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * Guards private routes by redirecting unauthenticated visitors to /login
 * while preserving the originally requested path for post-login redirect.
 * Shows a retry prompt if session restoration fails due to a temporary server outage.
 */
export default function ProtectedRoute({ children }) {
  const { user, loading, sessionError, retrySession, logout } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="page-center">
        <div className="loading-state">
          <span className="spinner spinner-dark" aria-hidden="true" />
          <p className="muted">Restoring your session...</p>
        </div>
      </div>
    );
  }

  if (!user && sessionError) {
    return (
      <main className="page-center">
        <div className="auth-card">
          <h1>Connection issue</h1>
          <p className="alert-error" role="alert">
            {sessionError}
          </p>
          <div className="inline-actions">
            <button type="button" className="btn btn-primary" onClick={retrySession}>
              Retry
            </button>
            <button type="button" className="btn btn-secondary" onClick={logout}>
              Back to Sign in
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
