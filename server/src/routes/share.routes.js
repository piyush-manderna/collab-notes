import { Router } from 'express';
import requireAuth from '../middleware/auth.js';
import {
  listCollaborators,
  shareNote,
  updateCollaboratorRole,
  revokeAccess,
} from '../controllers/share.controller.js';

const router = Router({ mergeParams: true });

// Every sharing endpoint requires a valid JWT and owner permission (checked in controller)
router.use(requireAuth);

router.get('/', listCollaborators);
router.post('/', shareNote);
router.patch('/:userId', updateCollaboratorRole);
router.delete('/:userId', revokeAccess);

export default router;
