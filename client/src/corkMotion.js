// Loose paperclips on the cork. Sweep the pointer through them to push them.
// They stay still if the user prefers reduced motion.
//
// Used by <PaperclipBackground /> on the login and signup pages only.
// startPaperclips(canvas) starts the animation and returns a function that stops it.

const COLORS = ['#3f4753', '#a3190f', '#14533a', '#163f7a'];
const CLIP_COUNT = 45;

// How long the login/signup page plays its exit animation before navigating (ms).
// Keep this slightly longer than the CSS transitions in index.css (0.4s - 0.45s).
export const AUTH_EXIT_MS = 450;

export function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// Delay to wait for the exit animation (0 when the user prefers reduced motion).
export function authExitDelay() {
  return prefersReducedMotion() ? 0 : AUTH_EXIT_MS;
}

export function startPaperclips(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};

  const still = prefersReducedMotion();
  const clips = Array.from({ length: CLIP_COUNT }, (_, i) => ({
    x: Math.random(), // position as a fraction of the screen
    y: Math.random(),
    angle: Math.random() * 6.28,
    vx: 0,
    vy: 0,
    spin: 0,
    color: COLORS[i % COLORS.length],
  }));

  let width = 0;
  let height = 0;
  let ratio = 1;
  let last = null;
  let running = false;
  let frameId = 0;

  function draw() {
    ctx.clearRect(0, 0, width, height);
    for (const c of clips) {
      ctx.save();
      ctx.translate(c.x * width, c.y * height);
      ctx.rotate(c.angle);
      ctx.scale(1.8, 1.8);
      ctx.shadowColor = 'rgba(40, 20, 0, 0.4)';
      ctx.shadowOffsetY = 3 * ratio;
      ctx.shadowBlur = 3;
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(8, -3);
      ctx.lineTo(-12, -3);
      ctx.arc(-12, 1, 4, -Math.PI / 2, Math.PI / 2, true);
      ctx.lineTo(11, 5);
      ctx.arc(11, -1, 6, Math.PI / 2, -Math.PI / 2, true);
      ctx.lineTo(-10, -7);
      ctx.stroke();
      ctx.restore();
    }
  }

  function resize() {
    ratio = window.devicePixelRatio || 1;
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    draw();
  }

  // Animate only while something is moving
  function tick() {
    frameId = 0;
    running = false;
    for (const c of clips) {
      c.x = (c.x + c.vx / width + 1) % 1;
      c.y = (c.y + c.vy / height + 1) % 1;
      c.angle += c.spin;
      c.vx *= 0.92;
      c.vy *= 0.92;
      c.spin *= 0.93;
      if (Math.abs(c.vx) + Math.abs(c.vy) + Math.abs(c.spin) > 0.02) running = true;
    }
    draw();
    if (running) frameId = requestAnimationFrame(tick);
  }

  function push(e) {
    const dx = last ? Math.max(-40, Math.min(40, e.clientX - last.x)) : 0;
    const dy = last ? Math.max(-40, Math.min(40, e.clientY - last.y)) : 0;
    last = { x: e.clientX, y: e.clientY };
    for (const c of clips) {
      if (Math.hypot(c.x * width - e.clientX, c.y * height - e.clientY) < 80) {
        c.vx += dx * 0.12;
        c.vy += dy * 0.12;
        c.spin += (dx - dy) * 0.004;
        if (!running) {
          running = true;
          frameId = requestAnimationFrame(tick);
        }
      }
    }
  }

  function pointerDown(e) {
    last = { x: e.clientX, y: e.clientY };
  }

  window.addEventListener('resize', resize);
  if (!still) {
    window.addEventListener('pointermove', push, { passive: true });
    window.addEventListener('pointerdown', pointerDown);
  }
  resize();

  return function stop() {
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', push);
    window.removeEventListener('pointerdown', pointerDown);
    if (frameId) cancelAnimationFrame(frameId);
    running = false;
  };
}
