import { Router } from 'express';
import requireAuth from '../middleware/auth.js';
import {
  listNotes,
  createNote,
  getNote,
  updateNote,
  deleteNote,
} from '../controllers/notes.controller.js';

const router = Router();

// Every notes endpoint requires a valid JWT
router.use(requireAuth);

router.get('/', listNotes);
router.post('/', createNote);
router.get('/:id', getNote);
router.patch('/:id', updateNote);
router.delete('/:id', deleteNote);

export default router;
