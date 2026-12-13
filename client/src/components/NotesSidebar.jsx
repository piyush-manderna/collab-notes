import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchNotes } from '../api/notes.js';
import { useAuth } from '../context/AuthContext.jsx';

// Remember the last list per user so the sidebar doesn't flash empty when switching notes.
let cachedLists = null;

function NoteLinks({ notes, currentId, showRole, emptyText }) {
  if (notes.length === 0) {
    return <p className="sidebar-empty">{emptyText}</p>;
  }

  return (
    <ul className="sidebar-list">
      {notes.map((n) => {
        const isCurrent = String(n.id) === String(currentId);
        return (
          <li key={n.id}>
            <Link
              to={`/notes/${n.id}`}
              className={`sidebar-item ${isCurrent ? 'is-current' : ''}`}
              aria-current={isCurrent ? 'page' : undefined}
              title={n.title}
            >
              <span className="sidebar-item-title">{n.title}</span>
              {showRole && <span className={`role-badge role-${n.role}`}>{n.role}</span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Left sidebar on the editor page: quick links to your notes and notes shared with you.
 */
export default function NotesSidebar({ currentId }) {
  const { user } = useAuth();
  const userId = user?.id;
  const cached = cachedLists && cachedLists.userId === userId ? cachedLists.lists : null;

  const [lists, setLists] = useState(cached || { myNotes: [], sharedWithMe: [] });
  const [loading, setLoading] = useState(!cached);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const data = await fetchNotes();
        if (!active) return;
        const next = {
          myNotes: data.myNotes || [],
          sharedWithMe: data.sharedWithMe || [],
        };
        cachedLists = { userId, lists: next };
        setLists(next);
        setFailed(false);
      } catch {
        if (active) setFailed(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [userId]);

  const hasAny = lists.myNotes.length > 0 || lists.sharedWithMe.length > 0;

  return (
    <nav className="editor-sidebar" aria-label="Your notes">
      <Link to="/" className="sidebar-back">
        &larr; All notes
      </Link>

      {loading && !hasAny ? (
        <p className="sidebar-empty">Loading...</p>
      ) : failed && !hasAny ? (
        <p className="sidebar-empty">Couldn&apos;t load your notes.</p>
      ) : (
        <>
          <h2 className="sidebar-label">My notes</h2>
          <NoteLinks
            notes={lists.myNotes}
            currentId={currentId}
            showRole={false}
            emptyText="No notes yet."
          />

          <h2 className="sidebar-label">Shared with me</h2>
          <NoteLinks
            notes={lists.sharedWithMe}
            currentId={currentId}
            showRole
            emptyText="Nothing shared yet."
          />
        </>
      )}
    </nav>
  );
}
