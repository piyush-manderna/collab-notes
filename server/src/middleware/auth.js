import jwt from 'jsonwebtoken';
import env from '../config/env.js';

/**
 * Verifies a JWT token string and returns the decoded user payload.
 * Extracted into a helper so both Express middleware and Hocuspocus
 * WebSocket authentication use the exact same verification logic.
 */
export function verifyToken(token) {
  const decoded = jwt.verify(token, env.jwtSecret);
  return {
    id: decoded.id,
    email: decoded.email,
    name: decoded.name,
  };
}

/**
 * Express middleware that protects private routes using a Bearer JWT.
 * Attaches the authenticated user to req.user or responds with 401.
 */
export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    req.user = verifyToken(token);
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export default requireAuth;
