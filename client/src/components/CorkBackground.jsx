import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * "Paper flutter" background.
 * Scraps of coloured paper drift down the cork board, sway and flip in the
 * air. Move the cursor (or drag a finger) through them to blow them away.
 *
 * Shown on every page except login and register. It sits behind all content
 * (z-index -1, pointer-events none), so it never blocks clicks or typing.
 * Respects "reduce motion" (static scraps, no animation) and pauses when the
 * browser tab is hidden.
 */
const HIDDEN_ON = ['/login', '/register'];
const COLORS = ['#fff59d', '#ffd3e2', '#b9dcf9', '#c6efa3', '#ffd6a8', '#fffbd0'];

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export default function CorkBackground() {
  const canvasRef = useRef(null);
  const { pathname } = useLocation();
  const hidden = HIDDEN_ON.includes(pathname);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || hidden) return undefined;
    const ctx = canvas.getContext('2d');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let w = 0;
    let h = 0;
    let raf = 0;
    let resizeTimer = 0;
    let scraps = [];
    const mouse = { x: -9999, y: -9999, lx: -9999, ly: -9999, vx: 0, vy: 0, on: false };

    function build() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = clamp(Math.round((w * h) / 42000), 18, 38);
      scraps = Array.from({ length: count }, (_, i) => ({
        x: rnd(0, w),
        y: rnd(0, h),
        w: rnd(16, 34),
        h: rnd(12, 24),
        rot: rnd(0, Math.PI * 2),
        vrot: rnd(-0.02, 0.02),
        z: rnd(0.6, 1.3), // depth: bigger z falls a little faster
        phase: rnd(0, Math.PI * 2),
        vx: 0,
        vy: rnd(0.3, 0.8),
        color: COLORS[i % COLORS.length],
      }));
    }

    function draw(t) {
      ctx.clearRect(0, 0, w, h);

      mouse.vx = clamp(mouse.x - mouse.lx, -40, 40);
      mouse.vy = clamp(mouse.y - mouse.ly, -40, 40);
      mouse.lx = mouse.x;
      mouse.ly = mouse.y;

      for (const s of scraps) {
        const base = 0.55 * s.z;
        if (!reduce) {
          s.vy += (base - s.vy) * 0.03;
          s.vx *= 0.96;

          if (mouse.on) {
            const dx = s.x - mouse.x;
            const dy = s.y - mouse.y;
            const d = Math.hypot(dx, dy) || 1;
            if (d < 170) {
              const k = 1 - d / 170;
              s.vx += (dx / d) * k * 1.1 + mouse.vx * 0.02 * k;
              s.vy += (dy / d) * k * 1.1 + mouse.vy * 0.02 * k;
            }
          }

          s.x += Math.sin(t * 0.0012 + s.phase) * 0.45 + s.vx;
          s.y += s.vy;
          s.rot += s.vrot + s.vx * 0.02;

          if (s.y > h + 40) {
            s.y = -40;
            s.x = rnd(0, w);
            s.vy = base;
          }
          if (s.x < -40) s.x = w + 40;
          if (s.x > w + 40) s.x = -40;
        }

        const flip = reduce ? 1 : 0.3 + 0.7 * Math.abs(Math.cos(t * 0.0022 + s.phase));
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.rot);
        ctx.scale(1, flip);
        ctx.shadowColor = 'rgba(60,35,10,0.35)';
        ctx.shadowBlur = 7;
        ctx.shadowOffsetY = 4;
        ctx.fillStyle = s.color;
        ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
        ctx.restore();
      }
    }

    function loop(t) {
      draw(t);
      raf = requestAnimationFrame(loop);
    }

    function onMove(e) {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.on = true;
    }
    function onLeave() {
      mouse.on = false;
    }
    function onVisibility() {
      cancelAnimationFrame(raf);
      if (!document.hidden && !reduce) raf = requestAnimationFrame(loop);
    }
    function onResize() {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        build();
        if (reduce) draw(0);
      }, 150);
    }

    build();
    window.addEventListener('resize', onResize);
    if (reduce) {
      draw(0); // static scraps, no animation
    } else {
      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerdown', onMove, { passive: true });
      document.addEventListener('pointerleave', onLeave);
      document.addEventListener('visibilitychange', onVisibility);
      raf = requestAnimationFrame(loop);
    }

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onMove);
      document.removeEventListener('pointerleave', onLeave);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [hidden]);

  if (hidden) return null;
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100%',
        height: '100%',
        zIndex: -1,
        pointerEvents: 'none',
      }}
    />
  );
}
