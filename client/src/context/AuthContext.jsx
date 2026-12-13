import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { fetchCurrentUser, loginUser, registerUser } from '../api/auth.js';
import { getApiErrorMessage, TOKEN_STORAGE_KEY } from '../api/http.js';

const AuthContext = createContext(null);

/**
 * Provides authentication state (user, token, loading, sessionError) and actions
 * (login, register, logout, retrySession) across the React component tree.
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));
  const [sessionError, setSessionError] = useState('');
  const [restoreAttempt, setRestoreAttempt] = useState(0);

  // Set right after a successful login/register: the user is already known,
  // so the session-restore effect must not re-fetch it or flash a loading screen.
  const skipRestoreRef = useRef(false);

  const saveSession = useCallback((nextToken, nextUser) => {
    skipRestoreRef.current = localStorage.getItem(TOKEN_STORAGE_KEY) !== nextToken;
    localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    setSessionError('');
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setSessionError('');
    setToken(null);
    setUser(null);
  }, []);

  const retrySession = useCallback(() => {
    setRestoreAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      if (!token) {
        setLoading(false);
        setSessionError('');
        return;
      }

      if (skipRestoreRef.current) {
        skipRestoreRef.current = false;
        setLoading(false);
        setSessionError('');
        return;
      }

      setLoading(true);
      setSessionError('');

      try {
        const data = await fetchCurrentUser();
        if (active) {
          setUser(data.user);
        }
      } catch (err) {
        if (!active) return;
        if (err?.response?.status === 401) {
          logout();
        } else {
          setSessionError(
            getApiErrorMessage(err, 'Unable to connect to the server to verify your session.')
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, [token, logout, restoreAttempt]);

  const login = useCallback(
    async (credentials) => {
      const data = await loginUser(credentials);
      saveSession(data.token, data.user);
      return data.user;
    },
    [saveSession]
  );

  const register = useCallback(
    async (payload) => {
      const data = await registerUser(payload);
      saveSession(data.token, data.user);
      return data.user;
    },
    [saveSession]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        sessionError,
        login,
        register,
        logout,
        retrySession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
