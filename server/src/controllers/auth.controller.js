import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';
import env from '../config/env.js';
import { createHttpError } from '../middleware/errorHandler.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_ROUNDS = 10;

function signAuthToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, name: user.name },
    env.jwtSecret,
    { expiresIn: '7d' }
  );
}

/**
 * POST /api/auth/register
 * Creates a new user with a bcrypt-hashed password and returns a signed JWT.
 */
export async function register(req, res, next) {
  try {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!name || name.length > 100) {
      throw createHttpError(400, 'Name is required (max 100 characters)');
    }
    if (!EMAIL_REGEX.test(email) || email.length > 255) {
      throw createHttpError(400, 'A valid email address is required');
    }
    if (password.length < 6) {
      throw createHttpError(400, 'Password must be at least 6 characters');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    const [result] = await pool.query(
      'INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)',
      [name, email, passwordHash]
    );

    const user = { id: result.insertId, name, email };
    const token = signAuthToken(user);

    return res.status(201).json({ token, user });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return next(createHttpError(409, 'An account with this email already exists'));
    }
    return next(err);
  }
}

/**
 * POST /api/auth/login
 * Verifies credentials against the stored bcrypt hash and returns a signed JWT.
 */
export async function login(req, res, next) {
  try {
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      throw createHttpError(400, 'Email and password are required');
    }

    const [rows] = await pool.query(
      'SELECT id, name, email, password_hash FROM users WHERE email = ? LIMIT 1',
      [email]
    );

    if (rows.length === 0) {
      throw createHttpError(401, 'Invalid email or password');
    }

    const userRow = rows[0];
    const isMatch = await bcrypt.compare(password, userRow.password_hash);
    if (!isMatch) {
      throw createHttpError(401, 'Invalid email or password');
    }

    const user = { id: userRow.id, name: userRow.name, email: userRow.email };
    const token = signAuthToken(user);

    return res.json({ token, user });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/auth/me
 * Returns the currently authenticated user's profile (excluding password_hash).
 */
export async function me(req, res, next) {
  try {
    const [rows] = await pool.query(
      'SELECT id, name, email, created_at FROM users WHERE id = ? LIMIT 1',
      [req.user.id]
    );

    if (rows.length === 0) {
      throw createHttpError(401, 'User account not found');
    }

    return res.json({ user: rows[0] });
  } catch (err) {
    return next(err);
  }
}
