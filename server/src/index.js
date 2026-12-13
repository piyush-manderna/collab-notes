import http from 'http';
import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import env from './config/env.js';
import healthRoutes from './routes/health.routes.js';
import authRoutes from './routes/auth.routes.js';
import notesRoutes from './routes/notes.routes.js';
import shareRoutes from './routes/share.routes.js';
import versionsRoutes from './routes/versions.routes.js';
import errorHandler, { createHttpError } from './middleware/errorHandler.js';
import hocuspocus from './collab/hocuspocus.js';

const app = express();

// Allow only configured frontend origins (supports comma-separated CLIENT_URL).
// Requests without an Origin header (e.g., health probes, curl) are permitted.
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.clientUrls.includes(origin)) {
        return callback(null, true);
      }
      // Local development only: allow any localhost / 127.0.0.1 port (Vite moves to
      // 5174, 5175... when 5173 is busy, which would otherwise be blocked by CORS).
      if (
        process.env.NODE_ENV !== 'production' &&
        /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
      ) {
        return callback(null, true);
      }
      return callback(createHttpError(403, `CORS blocked for origin: ${origin}`));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '2mb' }));

// Public health check (no auth, no database dependency)
app.use('/health', healthRoutes);

// REST API routes
app.use('/api/auth', authRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/notes/:id/share', shareRoutes);
app.use('/api/notes/:id/versions', versionsRoutes);

// Fallback for unknown endpoints
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use(errorHandler);

// Create ONE Node HTTP server so both Express REST and Hocuspocus WebSocket upgrades
// share the exact same port (required for Render free tier single-port hosting).
const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (request, socket, head) => {
  const { pathname } = new URL(
    request.url || '/',
    `http://${request.headers.host || 'localhost'}`
  );

  if (pathname !== '/collaboration') {
    socket.destroy();
    return;
  }

  wss.handleUpgrade(request, socket, head, (ws) => {
    hocuspocus.handleConnection(ws, request);
  });
});

// Listen on 0.0.0.0 (not localhost) so cloud containers can route external traffic in.
server.listen(env.port, '0.0.0.0', () => {
  console.log(`Server listening on http://0.0.0.0:${env.port}`);
});
