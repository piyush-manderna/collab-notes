import { createHttpError } from '../middleware/errorHandler.js';
import { requireNoteAccess } from '../services/permissions.js';
import { getLiveDocument } from '../collab/hocuspocus.js';
import {
  createSnapshot,
  getVersion,
  listVersions,
  restoreSnapshot,
} from '../services/versions.js';

function parseVersionId(rawVersionId) {
  const versionId = Number(rawVersionId);
  if (!Number.isInteger(versionId) || versionId <= 0) {
    throw createHttpError(400, 'Invalid version id');
  }
  return versionId;
}

/**
 * GET /api/notes/:id/versions
 * Lists saved snapshots with timestamps and author names. Owner and editors only.
 */
export async function getVersionsHandler(req, res, next) {
  try {
    const { noteId } = await requireNoteAccess(req.user.id, req.params.id, [
      'owner',
      'editor',
    ]);

    const versions = await listVersions(noteId);
    return res.json({ versions });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/notes/:id/versions
 * Manually saves a snapshot of the note's current state. Owner and editors only.
 */
export async function createVersionHandler(req, res, next) {
  try {
    const { noteId } = await requireNoteAccess(req.user.id, req.params.id, [
      'owner',
      'editor',
    ]);

    const label = typeof req.body?.label === 'string' ? req.body.label : null;
    const version = await createSnapshot({
      noteId,
      createdBy: req.user.id,
      label: label || 'Manual snapshot',
      skipIfUnchanged: false,
      liveDoc: getLiveDocument(noteId),
    });

    return res.status(201).json({ version });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/notes/:id/versions/:versionId
 * Fetches a single version including its binary Yjs state (base64) for preview.
 * Owner and editors only.
 */
export async function getVersionDetailHandler(req, res, next) {
  try {
    const { noteId } = await requireNoteAccess(req.user.id, req.params.id, [
      'owner',
      'editor',
    ]);
    const versionId = parseVersionId(req.params.versionId);

    const version = await getVersion(noteId, versionId);
    return res.json({ version });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/notes/:id/versions/:versionId/restore
 * Snapshots the current state first, then restores the target version into
 * both MySQL and the live Hocuspocus document. Owner only.
 */
export async function restoreVersionHandler(req, res, next) {
  try {
    const { noteId } = await requireNoteAccess(req.user.id, req.params.id, ['owner']);
    const versionId = parseVersionId(req.params.versionId);

    const result = await restoreSnapshot({
      noteId,
      versionId,
      actorUserId: req.user.id,
      liveDoc: getLiveDocument(noteId),
    });

    return res.json({
      message: 'Version restored',
      ...result,
    });
  } catch (err) {
    return next(err);
  }
}
