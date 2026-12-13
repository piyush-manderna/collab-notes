import mysql from 'mysql2/promise';
import env from './env.js';

/**
 * MySQL connection pool shared across all REST handlers and WebSocket persistence.
 * Uses a pool instead of a single connection so concurrent requests do not block
 * each other and dropped idle connections are automatically replaced.
 */
const poolConfig = {
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.database,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  // Keep TCP connections alive so hosted databases don't silently drop idle ones.
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
};

// TiDB Cloud Starter (and most managed MySQL hosts) require TLS 1.2+ encryption.
if (env.db.ssl) {
  poolConfig.ssl = {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: true,
  };
} else {
  // Local MySQL 8 uses caching_sha2_password without TLS. Allow fetching its public
  // key so login works on localhost. Never enabled when DB_SSL=true (TiDB / Render).
  poolConfig.allowPublicKeyRetrieval = true;
}

const pool = mysql.createPool(poolConfig);

export default pool;
