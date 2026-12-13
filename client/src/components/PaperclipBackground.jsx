import { useEffect, useRef, useState } from 'react';
import { startPaperclips } from '../corkMotion.js';

/**
 * Interactive paperclip background for the login and signup pages.
 * It is mounted only by those pages, so it disappears everywhere else.
 * Fades in on mount and fades out when `leaving` is true.
 */
export default function PaperclipBackground({ leaving = false }) {
  const canvasRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const stop = startPaperclips(canvasRef.current);
    // Small delay so the browser paints opacity 0 first and the fade-in can play
    const timer = window.setTimeout(() => setReady(true), 30);
    return () => {
      window.clearTimeout(timer);
      stop();
    };
  }, []);

  const className = [
    'cork-clips',
    ready && !leaving ? 'is-visible' : '',
    leaving ? 'is-leaving' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
}
