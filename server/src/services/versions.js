import * as Y from 'yjs';
import pool from '../config/db.js';
import { createHttpError } from '../middleware/errorHandler.js';

/**
 * Extracts a deterministic string representation of a Yjs document's ProseMirror
 * XML fragment so auto-saves can tell whether visible content actually changed.
 */
function getXmlSnapshotSignature(stateBuffer) {
  const tempDoc = new Y.Doc();
  try {
    if (stateBuffer && stateBuffer.length > 0) {
      Y.applyUpdate(tempDoc, new Uint8Array(stateBuffer));
    }
    return tempDoc.getXmlFragment('default').toString();
  } finally {
    tempDoc.destroy();
  }
}

/**
 * Replaces the 'default' Y.XmlFragment inside targetDoc with clones of the nodes
 * from sourceDoc. Because this creates fresh Yjs operations inside targetDoc,
 * connected clients receive the restored state cleanly via CRDT sync.
 */
function replaceXmlFragmentContent(targetDoc, sourceDoc) {
  const targetFragment = targetDoc.getXmlFragment('default');
  const sourceFragment = sourceDoc.getXmlFragment('default');

  if (targetFragment.length > 0) {
    targetFragment.delete(0, targetFragment.length);
  }

  const clonedNodes = sourceFragment.toArray().map((node) => node.clone());
  if (clonedNodes.length > 0) {
    targetFragment.insert(0, clonedNodes);
  }
}

async function readCurrentStateBuffer(noteId, liveDoc = null) {
  if (liveDoc) {
    return Buffer.from(Y.encodeStateAsUpdate(liveDoc));
  }

  const [rows] = await pool.query(
    'SELECT ydoc_state FROM notes WHERE id = ? LIMIT 1',
    [noteId]
  );

  if (rows.length === 0) {
    throw createHttpError(404, 'Note not found');
  }

  if (rows[0].ydoc_state && rows[0].ydoc_state.length > 0) {
    return Buffer.from(rows[0].ydoc_state);
  }

  const emptyDoc = new Y.Doc();
  try {
    return Buffer.from(Y.encodeStateAsUpdate(emptyDoc));
  } finally {
    emptyDoc.destroy();
  }
}

/**
 * Saves a version snapshot of a note.
 * When skipIfUnchanged is true (used by 5-minute auto-save), returns null if
 * the note's content matches the most recent saved version.
 */
export async function createSnapshot({
  noteId,
  createdBy = null,
  label = null,
  skipIfUnchanged = false,
  liveDoc = null,
}) {
  const stateBuffer = await readCurrentStateBuffer(noteId, liveDoc);

  if (skipIfUnchanged) {
    const [latestRows] = await pool.query(
      `SELECT ydoc_state
       FROM note_versions
       WHERE note_id = ?
       ORDER BY created_at DESC, id DESC
       LIMIT 1`,
      [noteId]
    );

    if (latestRows.length > 0) {
      const currentSig = getXmlSnapshotSignature(stateBuffer);
      const latestSig = getXmlSnapshotSignature(latestRows[0].ydoc_state);
      if (currentSig === latestSig) {
        return null;
      }
    }
  }

  const cleanLabel =
    typeof label === 'string' && label.trim() ? label.trim().slice(0, 255) : null;

  const [result] = await pool.query(
    `INSERT INTO note_versions (note_id, ydoc_state, created_by, label)
     VALUES (?, ?, ?, ?)`,
    [noteId, stateBuffer, createdBy, cleanLabel]
  );

  const [rows] = await pool.query(
    `SELECT v.id, v.note_id, v.created_by,
            COALESCE(u.name, 'System') AS author_name,
            v.label, v.created_at
     FROM note_versions v
     LEFT JOIN users u ON u.id = v.created_by
     WHERE v.id = ?
     LIMIT 1`,
    [result.insertId]
  );

  return rows[0];
}

/**
 * Lists all saved snapshots for a note (newest first), excluding heavy binary blobs.
 */
export async function listVersions(noteId) {
  const [rows] = await pool.query(
    `SELECT v.id, v.note_id, v.created_by,
            COALESCE(u.name, 'System') AS author_name,
            v.label, v.created_at
     FROM note_versions v
     LEFT JOIN users u ON u.id = v.created_by
     WHERE v.note_id = ?
     ORDER BY v.created_at DESC, v.id DESC`,
    [noteId]
  );

  return rows;
}

/**
 * Fetches a single version including its base64-encoded Yjs state for read-only preview.
 */
export async function getVersion(noteId, versionId) {
  const [rows] = await pool.query(
    `SELECT v.id, v.note_id, v.created_by,
            COALESCE(u.name, 'System') AS author_name,
            v.label, v.created_at, v.ydoc_state
     FROM note_versions v
     LEFT JOIN users u ON u.id = v.created_by
     WHERE v.id = ? AND v.note_id = ?
     LIMIT 1`,
    [versionId, noteId]
  );

  if (rows.length === 0) {
    throw createHttpError(404, 'Version not found');
  }

  const row = rows[0];
  return {
    id: row.id,
    note_id: row.note_id,
    created_by: row.created_by,
    author_name: row.author_name,
    label: row.label,
    created_at: row.created_at,
    ydoc_state_base64: Buffer.from(row.ydoc_state).toString('base64'),
  };
}

/**
 * Restores a note to an older version.
 * 1. Snapshots the current state first so the restore itself can be undone.
 * 2. Replaces the live Y.Doc content (or persisted DB state) so connected
 *    collaborators immediately see the restored content.
 */
export async function restoreSnapshot({
  noteId,
  versionId,
  actorUserId,
  liveDoc = null,
}) {
  const [versionRows] = await pool.query(
    'SELECT id, ydoc_state FROM note_versions WHERE id = ? AND note_id = ? LIMIT 1',
    [versionId, noteId]
  );

  if (versionRows.length === 0) {
    throw createHttpError(404, 'Version not found');
  }

  // Save pre-restore backup so the owner can undo the restore if needed.
  const backupVersion = await createSnapshot({
    noteId,
    createdBy: actorUserId,
    label: 'Before restore',
    skipIfUnchanged: false,
    liveDoc,
  });

  const targetDoc = new Y.Doc();
  try {
    Y.applyUpdate(targetDoc, new Uint8Array(versionRows[0].ydoc_state));

    if (liveDoc) {
      // Mutate the live Hocuspocus Y.Doc inside a transaction so all connected
      // browsers receive the restored state immediately over WebSockets.
      liveDoc.transact(() => {
        replaceXmlFragmentContent(liveDoc, targetDoc);
      }, 'restore');

      const updatedBuffer = Buffer.from(Y.encodeStateAsUpdate(liveDoc));
      await pool.query('UPDATE notes SET ydoc_state = ? WHERE id = ?', [
        updatedBuffer,
        noteId,
      ]);
    } else {
      const currentBuffer = await readCurrentStateBuffer(noteId, null);
      const offlineDoc = new Y.Doc();
      try {
        if (currentBuffer.length > 0) {
          Y.applyUpdate(offlineDoc, new Uint8Array(currentBuffer));
        }
        offlineDoc.transact(() => {
          replaceXmlFragmentContent(offlineDoc, targetDoc);
        }, 'restore');

        const updatedBuffer = Buffer.from(Y.encodeStateAsUpdate(offlineDoc));
        await pool.query('UPDATE notes SET ydoc_state = ? WHERE id = ?', [
          updatedBuffer,
          noteId,
        ]);
      } finally {
        offlineDoc.destroy();
      }
    }
  } finally {
    targetDoc.destroy();
  }

  return {
    restoredVersionId: versionId,
    backupVersion,
  };
}
