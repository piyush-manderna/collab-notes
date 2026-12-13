import { useEffect, useState } from 'react';
import { subscribeServerWaking } from '../api/http.js';

/**
 * Displays a non-blocking banner whenever an API call or WebSocket handshake
 * is taking longer than expected (e.g., Render free tier waking from sleep).
 */
export default function ServerWakingBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    return subscribeServerWaking(setVisible);
  }, []);

  if (!visible) {
    return null;
  }

  return (
    <div className="waking-banner" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span>Server is waking up, this can take up to a minute...</span>
    </div>
  );
}
