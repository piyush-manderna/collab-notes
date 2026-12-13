import { Router } from 'express';
import requireAuth from '../middleware/auth.js';
import {
  createVersionHandler,
  getVersionDetailHandler,
  getVersionsHandler,
  restoreVersionHandler,
} from '../controllers/versions.controller.js';

const router = Router({ mergeParams: true });

// All version history endpoints require authentication; role rules are checked per handler
router.use(requireAuth);

router.get('/', getVersionsHandler);
router.post('/', createVersionHandler);
router.get('/:versionId', getVersionDetailHandler);
router.post('/:versionId/restore', restoreVersionHandler);

export default router;
