/**
 * Centralizes all Vite environment variables in one place so no component
 * or API module hardcodes server URLs.
 */
const rawApiUrl = import.meta.env.VITE_API_URL || '';
const rawWsUrl = import.meta.env.VITE_WS_URL || '';

if (!rawApiUrl) {
  console.error('VITE_API_URL is not set. Copy client/.env.example to client/.env.');
}

if (!rawWsUrl) {
  console.error('VITE_WS_URL is not set. Copy client/.env.example to client/.env.');
}

const env = {
  apiUrl: rawApiUrl.replace(/\/+$/, ''),
  wsUrl: rawWsUrl.replace(/\/+$/, ''),
};

export default env;
