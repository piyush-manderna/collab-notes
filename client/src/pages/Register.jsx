import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getApiErrorMessage } from '../api/http.js';
import PaperclipBackground from '../components/PaperclipBackground.jsx';
import { authExitDelay } from '../corkMotion.js';
import Logo from '../components/Logo.jsx';
import PasswordInput from '../components/PasswordInput.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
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
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
      });
      // Let the card and paperclips fade out before moving to the dashboard
      setLeaving(true);
      await new Promise((resolve) => setTimeout(resolve, authExitDelay()));
      navigate('/', { replace: true });
    } catch (err) {
      setLeaving(false);
      setError(getApiErrorMessage(err, 'Unable to create account'));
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
        <section className="auth-card" aria-labelledby="register-heading">
          <div className="auth-brand">
            <Logo size={40} />
            <span>CollabNotes</span>
          </div>
          <h1 id="register-heading">Create your account</h1>
          <p className="muted">Start writing and collaborating in real time.</p>

          {error && (
            <div className="alert-error" role="alert">
              {error}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="auth-form"
            aria-labelledby="register-heading"
            aria-busy={busy}
          >
            <div className="form-field">
              <label htmlFor="register-name">Full name</label>
              <input
                id="register-name"
                name="name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                maxLength={100}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="register-email">Email</label>
              <input
                id="register-email"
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
              <label htmlFor="register-password">Password</label>
              <span id="register-password-hint" className="field-hint">
                At least 6 characters.
              </span>
              <PasswordInput
                id="register-password"
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                minLength={6}
                aria-describedby="register-password-hint"
                required
              />
            </div>

            <button type="submit" className="btn btn-primary btn-full" disabled={busy}>
              {busy ? 'Creating account...' : 'Create account'}
            </button>
          </form>

          <p className="auth-switch">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </section>
      </main>
    </>
  );
}
