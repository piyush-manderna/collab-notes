import { useEffect, useRef, useState } from 'react';
import {
  fetchCollaborators,
  revokeNoteAccess,
  shareNote,
  updateCollaboratorRole,
} from '../api/notes.js';
import { getApiErrorMessage } from '../api/http.js';

/**
 * Modal dialog allowing the note owner to invite collaborators by email,
 * switch roles between "viewer" (read-only) and "editor", or revoke access.
 * Uses a native <dialog> opened via showModal() for built-in top-layer,
 * focus management, and Escape dismissal.
 */
export default function ShareModal({ noteId, noteTitle, isOpen, onClose }) {
  const dialogRef = useRef(null);

  const [collaborators, setCollaborators] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [email, setEmail] = useState('');
  const [role, setRole] = useState('editor');
  const [submitting, setSubmitting] = useState(false);
  const [busyUserId, setBusyUserId] = useState(null);

  // Sync open/close state with the native <dialog> modal API
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }

    // Light-dismiss fallback for browsers without native closedby="any" support
    if (!isOpen || 'closedBy' in HTMLDialogElement.prototype) {
      return undefined;
    }

    let pressedOutside = false;
    const isOutside = (event) => {
      const rect = dialog.getBoundingClientRect();
      return (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      );
    };

    const handlePointerDown = (event) => {
      pressedOutside = isOutside(event);
    };
    const handlePointerUp = (event) => {
      if (pressedOutside && isOutside(event)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);

    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;

    let active = true;
    setLoading(true);
    setError('');

    async function loadCollaborators() {
      try {
        const data = await fetchCollaborators(noteId);
        if (active) {
          setCollaborators(data.collaborators || []);
        }
      } catch (err) {
        if (active) {
          setError(getApiErrorMessage(err, 'Failed to load collaborators'));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadCollaborators();
    return () => {
      active = false;
    };
  }, [isOpen, noteId]);

  async function handleShareSubmit(e) {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail) return;

    setSubmitting(true);
    setError('');

    try {
      const data = await shareNote(noteId, { email: trimmedEmail, role });
      setCollaborators((prev) => {
        const filtered = prev.filter((c) => c.user_id !== data.collaborator.user_id);
        return [data.collaborator, ...filtered];
      });
      setEmail('');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to share note'));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRoleChange(userId, nextRole) {
    setBusyUserId(userId);
    setError('');

    try {
      const data = await updateCollaboratorRole(noteId, userId, nextRole);
      setCollaborators((prev) =>
        prev.map((c) => (c.user_id === userId ? data.collaborator : c))
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to update role'));
    } finally {
      setBusyUserId(null);
    }
  }

  async function handleRevoke(userId) {
    setBusyUserId(userId);
    setError('');

    try {
      await revokeNoteAccess(noteId, userId);
      setCollaborators((prev) => prev.filter((c) => c.user_id !== userId));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to revoke access'));
    } finally {
      setBusyUserId(null);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      closedby="any"
      aria-labelledby="share-modal-title"
      onClose={onClose}
    >
      <div className="modal-content">
        <div className="modal-header">
          <h1 id="share-modal-title" className="modal-title">
            Share &ldquo;{noteTitle}&rdquo;
          </h1>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-label="Close share dialog"
            onClick={() => dialogRef.current?.close()}
          >
            &times;
          </button>
        </div>

        {error && (
          <div className="alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleShareSubmit} className="share-form">
          <div className="share-input-row">
            <div className="share-email-field">
              <label htmlFor="share-email">User email</label>
              <input
                id="share-email"
                name="email"
                type="email"
                placeholder="colleague@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck="false"
                autoFocus
                required
              />
            </div>

            <div className="share-role-field">
              <label htmlFor="share-role">Role</label>
              <select
                id="share-role"
                name="role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                <option value="editor">Editor</option>
                <option value="viewer">Viewer (read-only)</option>
              </select>
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
            {submitting ? 'Sharing...' : 'Share note'}
          </button>
        </form>

        <section className="share-list-section" aria-label="People with access">
          <h2 className="share-subheading">People with access</h2>
          {loading ? (
            <p className="muted">Loading collaborators...</p>
          ) : collaborators.length === 0 ? (
            <p className="muted">Only you have access to this note.</p>
          ) : (
            <ul className="collaborator-list">
              {collaborators.map((collab) => {
                const isBusy = busyUserId === collab.user_id;
                return (
                  <li key={collab.user_id} className="collaborator-item">
                    <div className="collaborator-info">
                      <span className="collaborator-name">{collab.name}</span>
                      <span className="collaborator-email">{collab.email}</span>
                    </div>

                    <div className="collaborator-controls">
                      <label
                        htmlFor={`role-${collab.user_id}`}
                        className="visually-hidden"
                      >
                        Role for {collab.name}
                      </label>
                      <select
                        id={`role-${collab.user_id}`}
                        value={collab.role}
                        disabled={isBusy}
                        onChange={(e) =>
                          handleRoleChange(collab.user_id, e.target.value)
                        }
                      >
                        <option value="editor">Editor</option>
                        <option value="viewer">Viewer</option>
                      </select>

                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        disabled={isBusy}
                        onClick={() => handleRevoke(collab.user_id)}
                      >
                        Revoke
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </dialog>
  );
}
