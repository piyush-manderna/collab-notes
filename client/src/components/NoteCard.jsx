import { useState } from 'react';
import { Link } from 'react-router-dom';

const STICKY_COLORS = 6;

/** Stable sticky-note color (0-5) derived from the note id, so a note never changes color. */
function stickyIndex(id) {
  const s = String(id);
  let h = 0;
  for (let i = 0; i < s.length; i += 1) {
    h = (h * 31 + s.charCodeAt(i)) >>> 0;
  }
  return h % STICKY_COLORS;
}

/**
 * Displays a single note summary card in the Dashboard.
 * Rename and delete controls are rendered only when the current user is the owner.
 */
export default function NoteCard({ note, onRename, onDelete }) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(note.title);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const isOwner = note.role === 'owner';

  async function handleRenameSubmit(e) {
    e.preventDefault();
    const trimmed = draftTitle.trim();
    if (!trimmed) {
      setError('Title cannot be empty');
      return;
    }

    setBusy(true);
    setError('');
    try {
      await onRename(note.id, trimmed);
      setIsEditing(false);
    } catch (err) {
      setError(err.message || 'Failed to rename note');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteClick() {
    const confirmed = window.confirm(`Delete "${note.title}"? This cannot be undone.`);
    if (!confirmed) return;

    setBusy(true);
    setError('');
    try {
      await onDelete(note.id);
    } catch (err) {
      setError(err.message || 'Failed to delete note');
      setBusy(false);
    }
  }

  return (
    <article className={`note-card sticky-${stickyIndex(note.id)}`}>
      <div className="note-card-header">
        <span className={`role-badge role-${note.role}`}>{note.role}</span>
        <time className="note-time" dateTime={note.updated_at}>
          Updated {new Date(note.updated_at).toLocaleDateString()}
        </time>
      </div>

      {isEditing ? (
        <form onSubmit={handleRenameSubmit} className="inline-rename-form">
          <label htmlFor={`rename-${note.id}`} className="visually-hidden">
            Note title
          </label>
          <input
            id={`rename-${note.id}`}
            type="text"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            maxLength={255}
            autoFocus
            required
          />
          <div className="inline-actions">
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
              Save
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setIsEditing(false);
                setDraftTitle(note.title);
                setError('');
              }}
              disabled={busy}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <Link to={`/notes/${note.id}`} className="note-title-link">
          <h3 className="note-title">{note.title}</h3>
        </Link>
      )}

      {!isOwner && (
        <p className="note-owner">Shared by {note.owner_name}</p>
      )}

      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}

      <div className="note-card-footer">
        <Link to={`/notes/${note.id}`} className="btn btn-secondary btn-sm">
          Open
        </Link>

        {isOwner && !isEditing && (
          <div className="note-owner-actions">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setDraftTitle(note.title);
                setIsEditing(true);
              }}
              disabled={busy}
            >
              Rename
            </button>
            <button
              type="button"
              className="btn btn-danger-ghost btn-sm"
              onClick={handleDeleteClick}
              disabled={busy}
            >
              Delete
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
