import axios from 'axios';
import env from '../config/env.js';

export const TOKEN_STORAGE_KEY = 'collab_notes_token';

const SLOW_THRESHOLD_MS = 3000;
const REQUEST_TIMEOUT_MS = 20000;
const MAX_WAKE_RETRIES = 4;

// Simple pub/sub so any React component (ServerWakingBanner) can react when
// API requests or WebSocket connections are waiting for Render to wake up.
const wakingListeners = new Set();
const activeSlowSources = new Set();
let isWakingState = false;

function updateWakingState() {
  const next = activeSlowSources.size > 0;
  if (next !== isWakingState) {
    isWakingState = next;
    wakingListeners.forEach((listener) => listener(isWakingState));
  }
}

export function setSlowSource(sourceKey, isSlow) {
  if (isSlow) {
    activeSlowSources.add(sourceKey);
  } else {
    activeSlowSources.delete(sourceKey);
  }
  updateWakingState();
}

export function subscribeServerWaking(listener) {
  wakingListeners.add(listener);
  listener(isWakingState);
  return () => {
    wakingListeners.delete(listener);
  };
}

function isRetryableWakeError(err) {
  if (axios.isCancel(err)) return false;
  // Network error / timeout (no HTTP response) or 502/503/504 from waking proxy
  if (!err?.response) return true;
  const status = err.response.status;
  return status === 502 || status === 503 || status === 504;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let requestSequence = 0;

function clearSlowTimer(config) {
  if (!config?._wakeMeta) return;
  clearTimeout(config._wakeMeta.timer);
  setSlowSource(config._wakeMeta.id, false);
}

/**
 * Shared axios instance configured with the backend base URL.
 * Automatically attaches the stored JWT, detects slow cold-starts (>3s),
 * and retries transient network/502-504 errors while Render wakes up.
 */
const http = axios.create({
  baseURL: env.apiUrl,
  timeout: REQUEST_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
  },
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (!config._wakeMeta) {
    requestSequence += 1;
    const id = `http-${requestSequence}`;
    const timer = setTimeout(() => {
      setSlowSource(id, true);
    }, SLOW_THRESHOLD_MS);
    config._wakeMeta = { id, timer, retryCount: 0 };
  }

  return config;
});

http.interceptors.response.use(
  (response) => {
    clearSlowTimer(response.config);
    return response;
  },
  async (error) => {
    const config = error?.config;

    if (config && isRetryableWakeError(error)) {
      config._wakeMeta = config._wakeMeta || {
        id: `http-${++requestSequence}`,
        timer: null,
        retryCount: 0,
      };

      if (config._wakeMeta.retryCount < MAX_WAKE_RETRIES) {
        config._wakeMeta.retryCount += 1;
        // Keep the waking banner visible throughout retries
        clearTimeout(config._wakeMeta.timer);
        setSlowSource(config._wakeMeta.id, true);

        const backoffMs = config._wakeMeta.retryCount * 2000;
        await sleep(backoffMs);
        return http(config);
      }
    }

    clearSlowTimer(config);
    return Promise.reject(error);
  }
);

/**
 * Extracts a human-readable error message from an Axios error.
 */
export function getApiErrorMessage(err, fallback = 'Something went wrong') {
  if (!err?.response && err?.code === 'ECONNABORTED') {
    return 'Request timed out while waiting for the server. Please try again.';
  }
  if (!err?.response && err?.message === 'Network Error') {
    return 'Unable to reach the server. Please check your connection and try again.';
  }
  return err?.response?.data?.error || err?.message || fallback;
}

export default http;
