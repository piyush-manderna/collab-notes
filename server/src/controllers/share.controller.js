import pool from '../config/db.js';
import { createHttpError } from '../middleware/errorHandler.js';
import { requireNoteAccess } from '../services/permissions.js';
import { disconnectNoteUser } from '../collab/hocuspocus.js';

const VALID_ROLES = new Set(['viewer', 'editor']);

function parseValidRole(rawRole) {
  if (typeof rawRole !== 'string' || !VALID_ROLES.has(rawRole)) {
    throw createHttpError(400, 'Role must be either "viewer" or "editor"');
  }
  return rawRole;
}

/**
 * GET /api/notes/:id/share
 * Lists all users who currently have shared access to the note. Owner only.
 */
export async function listCollaborators(req, res, next) {
  try {
    const { noteId } = await requireNoteAccess(req.user.id, req.params.id, ['owner']);

    const [collaborators] = await pool.query(
      `SELECT na.user_id, u.name, u.email, na.role, na.created_at
       FROM note_access na
       JOIN users u ON u.id = na.user_id
       WHERE na.note_id = ?
       ORDER BY u.name ASC`,
      [noteId]
    );

    return res.json({ collaborators });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/notes/:id/share
 * Grants or updates access for a registered user by email. Owner only.
 */
export async function shareNote(req, res, next) {
  try {
    const { noteId } = await requireNoteAccess(req.user.id, req.params.id, ['owner']);

    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    if (!email) {
      throw createHttpError(400, 'Collaborator email is required');
    }

    const role = parseValidRole(req.body?.role);

    const [userRows] = await pool.query(
      'SELECT id, name, email FROM users WHERE email = ? LIMIT 1',
      [email]
    );

    if (userRows.length === 0) {
      throw createHttpError(404, 'No registered user found with that email');
    }

    const targetUser = userRows[0];
    if (targetUser.id === req.user.id) {
      throw createHttpError(400, 'You are already the owner of this note');
    }

    await pool.query(
      `INSERT INTO note_access (note_id, user_id, role)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE role = VALUES(role)`,
      [noteId, targetUser.id, role]
    );

    // If the user is already connected over WebSocket, force re-auth with the new role.
    disconnectNoteUser(noteId, targetUser.id);

    const [rows] = await pool.query(
      `SELECT na.user_id, u.name, u.email, na.role, na.created_at
       FROM note_access na
       JOIN users u ON u.id = na.user_id
       WHERE na.note_id = ? AND na.user_id = ?
       LIMIT 1`,
      [noteId, targetUser.id]
    );

    return res.status(201).json({ collaborator: rows[0] });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/notes/:id/share/:userId
 * Changes an existing collaborator's role between "viewer" and "editor". Owner only.
 */
export async function updateCollaboratorRole(req, res, next) {
  try {
    const { noteId } = await requireNoteAccess(req.user.id, req.params.id, ['owner']);

    const targetUserId = Number(req.params.userId);
    if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
      throw createHttpError(400, 'Invalid collaborator user id');
    }

    const role = parseValidRole(req.body?.role);

    const [result] = await pool.query(
      'UPDATE note_access SET role = ? WHERE note_id = ? AND user_id = ?',
      [role, noteId, targetUserId]
    );

    if (result.affectedRows === 0) {
      throw createHttpError(404, 'Collaborator does not have access to this note');
    }

    disconnectNoteUser(noteId, targetUserId);

    const [rows] = await pool.query(
      `SELECT na.user_id, u.name, u.email, na.role, na.created_at
       FROM note_access na
       JOIN users u ON u.id = na.user_id
       WHERE na.note_id = ? AND na.user_id = ?
       LIMIT 1`,
      [noteId, targetUserId]
    );

    return res.json({ collaborator: rows[0] });
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/notes/:id/share/:userId
 * Revokes a user's access to the note and drops any active WebSocket session. Owner only.
 */
export async function revokeAccess(req, res, next) {
  try {
    const { noteId } = await requireNoteAccess(req.user.id, req.params.id, ['owner']);

    const targetUserId = Number(req.params.userId);
    if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
      throw createHttpError(400, 'Invalid collaborator user id');
    }

    const [result] = await pool.query(
      'DELETE FROM note_access WHERE note_id = ? AND user_id = ?',
      [noteId, targetUserId]
    );

    if (result.affectedRows === 0) {
      throw createHttpError(404, 'Collaborator does not have access to this note');
    }

    disconnectNoteUser(noteId, targetUserId);

    return res.json({ message: 'Access revoked' });
  } catch (err) {
    return next(err);
  }
}
