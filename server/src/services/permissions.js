import pool from '../config/db.js';
import { createHttpError } from '../middleware/errorHandler.js';

/**
 * Determines the effective role of a user for a given note.
 * Used as the single source of truth by REST controllers and Hocuspocus WebSockets.
 *
 * @param {number} userId
 * @param {number} noteId
 * @returns {Promise<'owner' | 'editor' | 'viewer' | null>}
 */
export async function getRole(userId, noteId) {
  const numericNoteId = Number(noteId);
  const numericUserId = Number(userId);

  if (!Number.isInteger(numericNoteId) || !Number.isInteger(numericUserId)) {
    return null;
  }

  const [noteRows] = await pool.query(
    'SELECT owner_id FROM notes WHERE id = ? LIMIT 1',
    [numericNoteId]
  );

  if (noteRows.length === 0) {
    return null;
  }

  if (noteRows[0].owner_id === numericUserId) {
    return 'owner';
  }

  const [accessRows] = await pool.query(
    'SELECT role FROM note_access WHERE note_id = ? AND user_id = ? LIMIT 1',
    [numericNoteId, numericUserId]
  );

  if (accessRows.length === 0) {
    return null;
  }

  return accessRows[0].role;
}

/**
 * Checks whether a note exists in the database.
 * Helps controllers distinguish 404 (missing note) from 403 (forbidden access).
 */
export async function noteExists(noteId) {
  const numericNoteId = Number(noteId);
  if (!Number.isInteger(numericNoteId)) {
    return false;
  }

  const [rows] = await pool.query(
    'SELECT id FROM notes WHERE id = ? LIMIT 1',
    [numericNoteId]
  );
  return rows.length > 0;
}

/**
 * Resolves a user's role on a note and throws 400/404/403 if invalid or unauthorized.
 * Optionally enforces a list of allowed roles (e.g., ['owner'] or ['owner', 'editor']).
 */
export async function requireNoteAccess(userId, rawNoteId, allowedRoles = null) {
  const noteId = Number(rawNoteId);
  if (!Number.isInteger(noteId) || noteId <= 0) {
    throw createHttpError(400, 'Invalid note id');
  }

  const role = await getRole(userId, noteId);
  if (!role) {
    const exists = await noteExists(noteId);
    if (!exists) {
      throw createHttpError(404, 'Note not found');
    }
    throw createHttpError(403, 'You do not have access to this note');
  }

  if (Array.isArray(allowedRoles) && !allowedRoles.includes(role)) {
    throw createHttpError(403, 'You do not have permission to perform this action');
  }

  return { noteId, role };
}
