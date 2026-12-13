import pool from '../config/db.js';
import { createHttpError } from '../middleware/errorHandler.js';
import { requireNoteAccess } from '../services/permissions.js';

/**
 * GET /api/notes
 * Lists notes owned by the user ("My notes") and notes shared with them ("Shared with me").
 */
export async function listNotes(req, res, next) {
  try {
    const [myNotes] = await pool.query(
      `SELECT n.id, n.title, n.owner_id, u.name AS owner_name, 'owner' AS role,
              n.updated_at, n.created_at
       FROM notes n
       JOIN users u ON u.id = n.owner_id
       WHERE n.owner_id = ?
       ORDER BY n.updated_at DESC`,
      [req.user.id]
    );

    const [sharedWithMe] = await pool.query(
      `SELECT n.id, n.title, n.owner_id, u.name AS owner_name, na.role,
              n.updated_at, n.created_at
       FROM note_access na
       JOIN notes n ON n.id = na.note_id
       JOIN users u ON u.id = n.owner_id
       WHERE na.user_id = ?
       ORDER BY n.updated_at DESC`,
      [req.user.id]
    );

    return res.json({ myNotes, sharedWithMe });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/notes
 * Creates a new empty note owned by the authenticated user.
 */
export async function createNote(req, res, next) {
  try {
    const rawTitle = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const title = rawTitle || 'Untitled Note';

    if (title.length > 255) {
      throw createHttpError(400, 'Title must be 255 characters or fewer');
    }

    const [result] = await pool.query(
      'INSERT INTO notes (owner_id, title) VALUES (?, ?)',
      [req.user.id, title]
    );

    const [rows] = await pool.query(
      `SELECT n.id, n.title, n.owner_id, u.name AS owner_name, 'owner' AS role,
              n.updated_at, n.created_at
       FROM notes n
       JOIN users u ON u.id = n.owner_id
       WHERE n.id = ? LIMIT 1`,
      [result.insertId]
    );

    return res.status(201).json({ note: rows[0] });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/notes/:id
 * Fetches metadata and current user's role for a single note.
 */
export async function getNote(req, res, next) {
  try {
    const { noteId, role } = await requireNoteAccess(req.user.id, req.params.id);

    const [rows] = await pool.query(
      `SELECT n.id, n.title, n.owner_id, u.name AS owner_name, u.email AS owner_email,
              n.updated_at, n.created_at
       FROM notes n
       JOIN users u ON u.id = n.owner_id
       WHERE n.id = ? LIMIT 1`,
      [noteId]
    );

    if (rows.length === 0) {
      throw createHttpError(404, 'Note not found');
    }

    return res.json({ note: { ...rows[0], role } });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/notes/:id
 * Renames a note. Restricted to the note owner.
 */
export async function updateNote(req, res, next) {
  try {
    const { noteId } = await requireNoteAccess(req.user.id, req.params.id, ['owner']);

    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    if (!title || title.length > 255) {
      throw createHttpError(400, 'A valid title (1-255 characters) is required');
    }

    await pool.query('UPDATE notes SET title = ? WHERE id = ?', [title, noteId]);

    const [rows] = await pool.query(
      `SELECT n.id, n.title, n.owner_id, u.name AS owner_name, 'owner' AS role,
              n.updated_at, n.created_at
       FROM notes n
       JOIN users u ON u.id = n.owner_id
       WHERE n.id = ? LIMIT 1`,
      [noteId]
    );

    return res.json({ note: rows[0] });
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/notes/:id
 * Deletes a note and its related access/version records. Restricted to the note owner.
 */
export async function deleteNote(req, res, next) {
  try {
    const { noteId } = await requireNoteAccess(req.user.id, req.params.id, ['owner']);

    await pool.query('DELETE FROM notes WHERE id = ?', [noteId]);

    return res.json({ message: 'Note deleted' });
  } catch (err) {
    return next(err);
  }
}
