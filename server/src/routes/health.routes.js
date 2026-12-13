import { Router } from 'express';

const router = Router();

/**
 * Lightweight health check for Render / uptime monitors.
 * Intentionally skips auth and DB queries so it responds immediately.
 */
router.get('/', (req, res) => {
  res.json({ status: 'ok' });
});

export default router;
