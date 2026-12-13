import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { createNote, deleteNote, fetchNotes, renameNote } from '../api/notes.js';
import { getApiErrorMessage } from '../api/http.js';
import NoteCard from '../components/NoteCard.jsx';
import Logo from '../components/Logo.jsx';

function getInitials(name) {
  const letters = (name || '')
    .trim()
    .split(/\s+/)
    .map((word) => word[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return letters || '?';
}

function countLabel(count) {
  return `${count} ${count === 1 ? 'note' : 'notes'}`;
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [myNotes, setMyNotes] = useState([]);
  const [sharedWithMe, setSharedWithMe] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [newTitle, setNewTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');

  const loadNotes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchNotes();
      setMyNotes(data.myNotes || []);
      setSharedWithMe(data.sharedWithMe || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load notes'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  async function handleCreateNote(e) {
    e.preventDefault();
    setCreating(true);
    setError('');

    try {
      const data = await createNote(newTitle.trim() || 'Untitled Note');
      setMyNotes((prev) => [data.note, ...prev]);
      setNewTitle('');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to create note'));
    } finally {
      setCreating(false);
    }
  }

  async function handleRenameNote(noteId, title) {
    try {
      const data = await renameNote(noteId, title);
      setMyNotes((prev) => prev.map((n) => (n.id === noteId ? data.note : n)));
    } catch (err) {
      throw new Error(getApiErrorMessage(err, 'Failed to rename note'));
    }
  }

  async function handleDeleteNote(noteId) {
    try {
      await deleteNote(noteId);
      setMyNotes((prev) => prev.filter((n) => n.id !== noteId));
    } catch (err) {
      throw new Error(getApiErrorMessage(err, 'Failed to delete note'));
    }
  }

  // Client-side filter by title (or owner name for shared notes)
  const q = query.trim().toLowerCase();
  const matches = (note) =>
    !q ||
    (note.title || '').toLowerCase().includes(q) ||
    (note.owner_name || '').toLowerCase().includes(q);
  const visibleMine = myNotes.filter(matches);
  const visibleShared = sharedWithMe.filter(matches);

  return (
    <div className="dashboard-layout">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <Logo size={32} />
            CollabNotes
          </div>
          <div className="topbar-user">
            <span className="user-avatar" aria-hidden="true">
              {getInitials(user?.name)}
            </span>
            <span className="user-pill">{user?.name}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={logout}>
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="dashboard-main">
        <section className="create-note-section dash-actions">
          <div className="search-box">
            <label htmlFor="note-search" className="visually-hidden">
              Search notes
            </label>
            <input
              id="note-search"
              name="search"
              type="text"
              placeholder="Search notes..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoComplete="off"
            />
          </div>

          <form onSubmit={handleCreateNote} className="create-note-form">
            <label htmlFor="new-note-title" className="visually-hidden">
              New note title
            </label>
            <input
              id="new-note-title"
              name="title"
              type="text"
              placeholder="New note title (optional)..."
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              maxLength={255}
            />
            <button type="submit" className="btn btn-primary" disabled={creating}>
              {creating ? 'Creating...' : '+ New Note'}
            </button>
          </form>
        </section>

        {error && (
          <div className="alert-error alert-with-action" role="alert">
            <span>{error}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={loadNotes}>
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="loading-state">
            <span className="spinner spinner-dark" aria-hidden="true" />
            <p className="muted">Loading your notes...</p>
          </div>
        ) : (
          <>
            <section className="notes-section" aria-labelledby="my-notes-heading">
              <div className="section-head">
                <h2 id="my-notes-heading">My notes</h2>
                <span className="section-count">{countLabel(visibleMine.length)}</span>
              </div>
              {myNotes.length === 0 ? (
                <p className="empty-state">
                  You haven&apos;t created any notes yet. Use &ldquo;+ New Note&rdquo; above to start.
                </p>
              ) : visibleMine.length === 0 ? (
                <p className="empty-state">No notes match &ldquo;{query.trim()}&rdquo;.</p>
              ) : (
                <div className="notes-grid">
                  {visibleMine.map((note) => (
                    <NoteCard
                      key={note.id}
                      note={note}
                      onRename={handleRenameNote}
                      onDelete={handleDeleteNote}
                    />
                  ))}
                </div>
              )}
            </section>

            <section className="notes-section" aria-labelledby="shared-notes-heading">
              <div className="section-head">
                <h2 id="shared-notes-heading">Shared with me</h2>
                <span className="section-count">{countLabel(visibleShared.length)}</span>
              </div>
              {sharedWithMe.length === 0 ? (
                <p className="empty-state">No notes have been shared with you yet.</p>
              ) : visibleShared.length === 0 ? (
                <p className="empty-state">No shared notes match &ldquo;{query.trim()}&rdquo;.</p>
              ) : (
                <div className="notes-grid">
                  {visibleShared.map((note) => (
                    <NoteCard key={note.id} note={note} />
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
