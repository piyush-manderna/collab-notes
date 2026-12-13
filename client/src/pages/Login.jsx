import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getApiErrorMessage } from '../api/http.js';
import PaperclipBackground from '../components/PaperclipBackground.jsx';
import { authExitDelay } from '../corkMotion.js';
import Logo from '../components/Logo.jsx';
import PasswordInput from '../components/PasswordInput.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [leaving, setLeaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await login({ email: email.trim(), password });
      // Let the card and paperclips fade out before moving to the dashboard
      setLeaving(true);
      await new Promise((resolve) => setTimeout(resolve, authExitDelay()));
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setLeaving(false);
      setError(getApiErrorMessage(err, 'Unable to sign in'));
    } finally {
      setSubmitting(false);
    }
  }

  const busy = submitting || leaving;

  return (
    <>
      <PaperclipBackground leaving={leaving} />
      <Link
        to="/"
        className="btn btn-secondary btn-sm"
        style={{
          position: 'fixed',
          top: '1rem',
          left: '1rem',
          zIndex: 5,
          opacity: leaving ? 0 : 1,
          pointerEvents: leaving ? 'none' : 'auto',
          transition: 'opacity 0.3s ease',
        }}
      >
        &larr; Back to homepage
      </Link>
      <main className={`auth-page${leaving ? ' is-leaving' : ''}`}>
        <section className="auth-card" aria-labelledby="login-heading">
          <div className="auth-brand">
            <Logo size={40} />
            <span>CollabNotes</span>
          </div>
          <h1 id="login-heading">Sign in to CollabNotes</h1>
          <p className="muted">Access your collaborative documents and shared notes.</p>

          {error && (
            <div className="alert-error" role="alert">
              {error}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="auth-form"
            aria-labelledby="login-heading"
            aria-busy={busy}
          >
            <div className="form-field">
              <label htmlFor="login-email">Email</label>
              <input
                id="login-email"
                name="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck="false"
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="login-password">Password</label>
              <PasswordInput
                id="login-password"
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </div>

            <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
              {busy ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          <p className="auth-switch">
            Don&apos;t have an account? <Link to="/register">Create one</Link>
          </p>
        </section>
      </main>
    </>
  );
}
