import { Server } from '@hocuspocus/server';
import * as Y from 'yjs';
import pool from '../config/db.js';
import { verifyToken } from '../middleware/auth.js';
import { getRole } from '../services/permissions.js';
import { createSnapshot } from '../services/versions.js';

const AUTO_SNAPSHOT_INTERVAL_MS = 5 * 60 * 1000;

// Tracks active 5-minute auto-snapshot timers per open document name (note id)
const autoSnapshotTimers = new Map();

function clearAutoSnapshotTimer(documentName) {
  const entry = autoSnapshotTimers.get(documentName);
  if (entry) {
    clearTimeout(entry.timer);
    autoSnapshotTimers.delete(documentName);
  }
}

/**
 * Shared Hocuspocus server instance for real-time Yjs document sync.
 * Attached to the main Express HTTP server via WebSocketServer({ noServer: true })
 * so REST and WebSocket traffic share a single port.
 */
const hocuspocus = Server.configure({
  quiet: true,
  stopOnSignals: false,
  // Debounce MySQL writes so rapid keystrokes batch into single LONGBLOB updates.
  debounce: 2000,
  maxDebounce: 10000,

  /**
   * Authenticates each WebSocket connection using the JWT sent by HocuspocusProvider
   * and enforces note-level permissions on the server.
   */
  async onAuthenticate({ token, documentName, connection }) {
    if (!token) {
      throw new Error('Authentication token is required');
    }

    let user;
    try {
      user = verifyToken(token);
    } catch {
      throw new Error('Invalid or expired authentication token');
    }

    const noteId = Number(documentName);
    if (!Number.isInteger(noteId) || noteId <= 0) {
      throw new Error('Invalid note document identifier');
    }

    const role = await getRole(user.id, noteId);
    if (!role) {
      throw new Error('You do not have access to this note');
    }

    // Viewers may receive updates and awareness, but Hocuspocus rejects their writes.
    if (role === 'viewer') {
      connection.readOnly = true;
    }

    return { user, role, noteId };
  },

  /**
   * Loads the persisted Yjs binary state (LONGBLOB) from MySQL into the live Y.Doc
   * when the first collaborator opens a note.
   */
  async onLoadDocument({ document, documentName }) {
    const noteId = Number(documentName);
    const [rows] = await pool.query(
      'SELECT ydoc_state FROM notes WHERE id = ? LIMIT 1',
      [noteId]
    );

    if (rows.length > 0 && rows[0].ydoc_state && rows[0].ydoc_state.length > 0) {
      Y.applyUpdate(document, new Uint8Array(rows[0].ydoc_state));
    }

    return document;
  },

  /**
   * Schedules a 5-minute auto-snapshot while a note is actively being edited.
   * Only creates a row in note_versions if the content actually changed.
   */
  async onChange({ document, documentName, context, transactionOrigin }) {
    if (transactionOrigin === 'restore') {
      return;
    }

    const editorUserId = context?.user?.id || null;
    const existing = autoSnapshotTimers.get(documentName);

    if (existing) {
      if (editorUserId) {
        existing.lastUserId = editorUserId;
      }
      return;
    }

    const entry = {
      lastUserId: editorUserId,
      timer: setTimeout(async () => {
        autoSnapshotTimers.delete(documentName);
        try {
          const liveDoc = hocuspocus.documents.get(documentName) || document;
          await createSnapshot({
            noteId: Number(documentName),
            createdBy: entry.lastUserId,
            label: 'Auto-save',
            skipIfUnchanged: true,
            liveDoc,
          });
        } catch (err) {
          console.error(`[Auto-snapshot failed for note ${documentName}]`, err);
        }
      }, AUTO_SNAPSHOT_INTERVAL_MS),
    };

    autoSnapshotTimers.set(documentName, entry);
  },

  /**
   * Persists the full encoded Yjs CRDT state back to MySQL (debounced).
   */
  async onStoreDocument({ document, documentName }) {
    const noteId = Number(documentName);
    const stateBuffer = Buffer.from(Y.encodeStateAsUpdate(document));

    await pool.query(
      'UPDATE notes SET ydoc_state = ? WHERE id = ?',
      [stateBuffer, noteId]
    );
  },

  /**
   * Cleans up pending auto-snapshot timers once all collaborators disconnect.
   */
  async afterUnloadDocument({ documentName }) {
    clearAutoSnapshotTimer(documentName);
  },
});

/**
 * Returns the active in-memory Hocuspocus Y.Doc for a note if anyone is connected.
 */
export function getLiveDocument(noteId) {
  return hocuspocus.documents.get(String(noteId)) || null;
}

/**
 * Closes any active WebSocket connections for a specific user on a note.
 * Called when the owner changes a collaborator's role or revokes access so
 * Hocuspocus re-runs onAuthenticate immediately on reconnect.
 */
export function disconnectNoteUser(noteId, userId) {
  const doc = hocuspocus.documents.get(String(noteId));
  if (!doc) {
    console.log(`[disconnectNoteUser] note ${noteId}, user ${userId}: no live document`);
    return;
  }

  const targetUserId = Number(userId);
  let closed = 0;
  for (const conn of doc.getConnections()) {
    // Compare as numbers: the id stored in the JWT may be a number or a numeric string.
    if (Number(conn.context?.user?.id) === targetUserId) {
      conn.close({ code: 4003, reason: 'Access updated' });
      closed += 1;
    }
  }
  console.log(`[disconnectNoteUser] note ${noteId}, user ${userId}: closed ${closed} connection(s)`);
}

export default hocuspocus;
