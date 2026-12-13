import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import * as Y from 'yjs';
import {
  HocuspocusProvider,
  HocuspocusProviderWebsocket,
} from '@hocuspocus/provider';
import env from '../config/env.js';
import { createVersion, fetchNote } from '../api/notes.js';
import { getApiErrorMessage, setSlowSource } from '../api/http.js';
import { useAuth } from '../context/AuthContext.jsx';
import Editor from '../components/Editor.jsx';
import PresenceBar, { getUserColor } from '../components/PresenceBar.jsx';
import ShareModal from '../components/ShareModal.jsx';
import VersionHistory from '../components/VersionHistory.jsx';
import NotesSidebar from '../components/NotesSidebar.jsx';
import Logo from '../components/Logo.jsx';

// Safety net: how often an open note re-checks the user's role (viewer / editor / revoked).
const ROLE_CHECK_INTERVAL_MS = 8000;

/**
 * Collaborative note page.
 * Loads note metadata/role via REST, then opens a resilient Hocuspocus
 * WebSocket connection that keeps reconnecting automatically if the Render
 * server is sleeping or temporarily unreachable.
 */
export default function NoteEditor() {
  const { id } = useParams();
  const { token, user } = useAuth();

  const [note, setNote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [collab, setCollab] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const [isSynced, setIsSynced] = useState(false);
  const [collabError, setCollabError] = useState('');

  const [shareOpen, setShareOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(true);
  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const [snapshotMessage, setSnapshotMessage] = useState('');
  const [versionRefreshKey, setVersionRefreshKey] = useState(0);

  const currentUser = useMemo(() => {
    if (!user) return null;
    return {
      id: user.id,
      name: user.name,
      color: getUserColor(user.id),
    };
  }, [user]);

  const loadNote = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchNote(id);
      setNote(data.note);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to load note'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  const [roleNotice, setRoleNotice] = useState('');
  const lastRefreshAt = useRef(0);
  const refreshInFlight = useRef(false);
  const currentRoleRef = useRef(null);

  useEffect(() => {
    currentRoleRef.current = note?.role ?? null;
  }, [note?.role]);

  const refreshNoteMetadata = useCallback(async () => {
    // Several triggers can fire together (socket close, re-auth, poll, tab focus):
    // run at most one request at a time and not more than once per second.
    const now = Date.now();
    if (refreshInFlight.current || now - lastRefreshAt.current < 1000) return;
    lastRefreshAt.current = now;
    refreshInFlight.current = true;

    try {
      const data = await fetchNote(id);

      const previousRole = currentRoleRef.current;
      if (previousRole && previousRole !== data.note.role) {
        setRoleNotice(`Your access was changed to ${data.note.role}.`);
        setTimeout(() => setRoleNotice(''), 6000);
      }

      setNote((prev) => {
        if (
          prev &&
          prev.id === data.note.id &&
          prev.role === data.note.role &&
          prev.title === data.note.title
        ) {
          return prev;
        }
        return data.note;
      });
    } catch (err) {
      const status = err?.response?.status;
      if (status === 403 || status === 404) {
        // Access was revoked (or the note was deleted): stop collaborating.
        setNote(null);
        setError(getApiErrorMessage(err, 'You no longer have access to this note'));
      }
      // Any other failure (network blip, server waking up) keeps the current view.
    } finally {
      refreshInFlight.current = false;
    }
  }, [id]);

  useEffect(() => {
    setNote(null);
    loadNote();
  }, [loadNote]);

  // Reconnect WebSocket when note id or role changes so readOnly enforcement stays exact
  const noteId = note?.id;
  const noteRole = note?.role;

  useEffect(() => {
    if (!noteId || !noteRole || !token || !currentUser) {
      return undefined;
    }

    setCollabError('');
    setIsSynced(false);
    setConnectionStatus('connecting');

    const slowKey = `ws-${noteId}`;
    let slowTimer = setTimeout(() => {
      setSlowSource(slowKey, true);
    }, 3000);

    const clearWsSlow = () => {
      if (slowTimer) {
        clearTimeout(slowTimer);
        slowTimer = null;
      }
      setSlowSource(slowKey, false);
    };

    const startWsSlowTimer = () => {
      if (slowTimer) return;
      slowTimer = setTimeout(() => {
        setSlowSource(slowKey, true);
      }, 3000);
    };

    let disposed = false;
    const ydoc = new Y.Doc();

    // Configure resilient reconnect backoff (unlimited attempts, capped at 8s)
    // so the provider keeps retrying cleanly while Render free tier wakes up.
    const socket = new HocuspocusProviderWebsocket({
      url: env.wsUrl,
      delay: 1500,
      minDelay: 1500,
      maxDelay: 8000,
      factor: 1.5,
      maxAttempts: 0,
      timeout: 0,
      messageReconnectTimeout: 30000,
      jitter: true,
    });

    const provider = new HocuspocusProvider({
      websocketProvider: socket,
      name: String(noteId),
      token,
      document: ydoc,
      onStatus({ status }) {
        setConnectionStatus(status);
        if (status === 'connected') {
          clearWsSlow();
          setCollabError('');
        } else {
          startWsSlowTimer();
        }
      },
      onSynced({ state }) {
        setIsSynced(state);
        if (state) {
          clearWsSlow();
        }
      },
      onAuthenticated() {
        // The server just (re)checked our permissions; make sure the UI matches.
        if (!disposed) refreshNoteMetadata();
      },
      onClose() {
        // Any close (not only code 4003) is a cue to re-check our role,
        // instead of waiting for a page reload.
        if (!disposed) refreshNoteMetadata();
      },
      onAuthenticationFailed({ reason }) {
        clearWsSlow();
        setCollabError(reason || 'WebSocket authentication failed');
        refreshNoteMetadata();
      },
    });

    provider.awareness?.setLocalStateField('user', currentUser);
    setCollab({ ydoc, provider });

    return () => {
      disposed = true;
      clearWsSlow();
      provider.destroy();
      socket.destroy();
      ydoc.destroy();
      setCollab(null);
    };
  }, [noteId, noteRole, token, currentUser, refreshNoteMetadata]);

  // Safety net: while the tab is visible, re-check our role every few seconds and
  // whenever the tab regains focus, in case the socket event never reaches the browser.
  useEffect(() => {
    if (!noteId) return undefined;

    const check = () => {
      if (document.visibilityState === 'visible') {
        refreshNoteMetadata();
      }
    };

    const timer = setInterval(check, ROLE_CHECK_INTERVAL_MS);
    window.addEventListener('focus', check);
    document.addEventListener('visibilitychange', check);

    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', check);
      document.removeEventListener('visibilitychange', check);
    };
  }, [noteId, refreshNoteMetadata]);

  async function handleSaveVersion() {
    if (!note || savingSnapshot) return;

    setSavingSnapshot(true);
    setSnapshotMessage('');

    try {
      await createVersion(note.id, 'Manual snapshot');
      setVersionRefreshKey((k) => k + 1);
      setSnapshotMessage('Version saved');
      setTimeout(() => setSnapshotMessage(''), 3000);
    } catch (err) {
      setCollabError(getApiErrorMessage(err, 'Failed to save version'));
    } finally {
      setSavingSnapshot(false);
    }
  }

  if (loading) {
    return (
      <div className="page-center">
        <div className="loading-state">
          <span className="spinner spinner-dark" aria-hidden="true" />
          <p className="muted">Loading note...</p>
        </div>
      </div>
    );
  }

  if (error || !note) {
    return (
      <main className="page-center">
        <div className="auth-card">
          <h1>Unable to open note</h1>
          <p className="alert-error" role="alert">
            {error || 'Note not found'}
          </p>
          <div className="inline-actions">
            <button type="button" className="btn btn-primary" onClick={loadNote}>
              Retry
            </button>
            <Link to="/" className="btn btn-secondary">
              Back to Dashboard
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const isOwner = note.role === 'owner';
  const editable = note.role !== 'viewer';
  const statusLabel =
    connectionStatus === 'connected'
      ? isSynced
        ? 'Synced'
        : 'Syncing...'
      : connectionStatus === 'connecting'
        ? 'Reconnecting...'
        : 'Disconnected';

  return (
    <div className="dashboard-layout editor-layout">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="editor-header-left">
            <Link to="/" className="brand brand-link" aria-label="CollabNotes dashboard">
              <Logo size={32} />
              <span className="brand-text">CollabNotes</span>
            </Link>
            <span className="crumb-sep" aria-hidden="true">
              /
            </span>
            <h1 className="editor-title">{note.title}</h1>
            <span className={`role-badge role-${note.role}`}>{note.role}</span>
            {!editable && <span className="muted read-only-hint">(Read-only)</span>}
          </div>

          <div className="editor-header-right">
            <PresenceBar provider={collab?.provider} />
            <span className={`status-pill status-${connectionStatus}`}>
              {statusLabel}
            </span>

            {editable && (
              <>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleSaveVersion}
                  disabled={savingSnapshot}
                >
                  {savingSnapshot ? 'Saving...' : 'Save version'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  aria-expanded={historyOpen}
                  onClick={() => setHistoryOpen((prev) => !prev)}
                >
                  History
                </button>
              </>
            )}

            {isOwner && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setShareOpen(true)}
              >
                Share
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="editor-shell">
        <NotesSidebar currentId={note.id} />
        <main className={`editor-main ${historyOpen ? 'editor-main-wide' : ''}`}>
          {!editable && (
            <div className="readonly-banner" role="status">
              You have <strong>viewer</strong> access to this note. Editing is disabled.
            </div>
          )}

          {connectionStatus === 'disconnected' && !collabError && (
            <div className="reconnect-banner" role="status">
              Connection lost. Reconnecting automatically &mdash; your local edits will sync once reconnected.
            </div>
          )}

          {roleNotice && (
            <div className="alert-success" role="status">
              {roleNotice}
            </div>
          )}

          {snapshotMessage && (
            <div className="alert-success" role="status">
              {snapshotMessage}
            </div>
          )}

          {collabError && (
            <div className="alert-error" role="alert">
              {collabError}
            </div>
          )}

          <div className={historyOpen && editable ? 'editor-workspace' : ''}>
            <div className="editor-workspace-main">
              {collab && currentUser ? (
                <Editor
                  ydoc={collab.ydoc}
                  provider={collab.provider}
                  currentUser={currentUser}
                  editable={editable}
                />
              ) : (
                <div className="loading-state">
                  <span className="spinner spinner-dark" aria-hidden="true" />
                  <p className="muted">Connecting to collaboration session...</p>
                </div>
              )}
            </div>

            {editable && (
              <VersionHistory
                noteId={note.id}
                isOwner={isOwner}
                isOpen={historyOpen}
                refreshKey={versionRefreshKey}
                onClose={() => setHistoryOpen(false)}
                onSaveNow={handleSaveVersion}
                savingSnapshot={savingSnapshot}
              />
            )}
          </div>
        </main>
      </div>

      {isOwner && (
        <ShareModal
          noteId={note.id}
          noteTitle={note.title}
          isOpen={shareOpen}
          onClose={() => setShareOpen(false)}
        />
      )}
    </div>
  );
}
