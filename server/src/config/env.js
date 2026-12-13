import dotenv from 'dotenv';

// Load variables from .env into process.env during local development.
// In production (Render), environment variables are injected by the platform.
dotenv.config();

/**
 * Parses a comma-separated list of allowed CORS origins from CLIENT_URL.
 * Example: "https://app.vercel.app,https://app-preview.vercel.app"
 */
function parseClientUrls(rawValue) {
  if (!rawValue) return [];
  return rawValue
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

const requiredVars = ['DB_HOST', 'DB_USER', 'DB_NAME', 'JWT_SECRET'];
const missingVars = requiredVars.filter((key) => !process.env[key]);

if (missingVars.length > 0) {
  throw new Error(
    `Missing required environment variables: ${missingVars.join(', ')}. ` +
      'Copy server/.env.example to server/.env and fill in the values.'
  );
}

const env = {
  port: Number(process.env.PORT) || 4000,
  db: {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME,
    ssl: process.env.DB_SSL === 'true',
  },
  jwtSecret: process.env.JWT_SECRET,
  clientUrls: parseClientUrls(process.env.CLIENT_URL),
};

export default env;
