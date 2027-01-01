// One-shot cinematic particle assembly for the cards visible on first load.
import { ANIMATION_CONFIG } from './config.js';

const CARD_SELECTOR = '.tile, .sheet[data-depth="0"], #contactCard';
const easeInOut = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
}

export function createParticleEntrance({ motion, onRelayout }) {
  const cfg = ANIMATION_CONFIG.entrance;
  let canvas = null, ctx = null, raf = 0, done = true, cards = [], particles = [], onDone = null;

  function finish() {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    for (const { el } of cards) {
      el.style.removeProperty('opacity');
      el.style.removeProperty('clip-path');
    }
    canvas?.remove();
    canvas = null; ctx = null; cards = []; particles = [];
    onRelayout?.();
    const cb = onDone; onDone = null;
    cb?.();
  }

  function abort() { finish(); }
  function onKey() { finish(); }

  function start(cb) {
    onDone = cb;
    if (motion.matches || document.hidden) { finish(); return; }
    try {
      const rects = [...document.querySelectorAll(CARD_SELECTOR)].map((el) => {
        const r = el.getBoundingClientRect();
        return { el, r };
      }).filter(({ el, r }) => r.width > 24 && r.height > 24 &&
        !el.closest('[hidden]') && getComputedStyle(el).visibility !== 'hidden' &&
        r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth);

      if (!rects.length) { finish(); return; }
      done = false;
      const coarse = innerWidth < 700 || (navigator.hardwareConcurrency || 8) <= 4;
      const perCard = coarse ? cfg.mobileParticlesPerCard : cfg.particlesPerCard;
      const W = innerWidth, H = innerHeight;
      const dpr = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2);

      canvas = document.createElement('canvas');
      canvas.id = 'entranceCanvas';
      canvas.setAttribute('aria-hidden', 'true');
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      document.body.append(canvas);
      ctx = canvas.getContext('2d');
      if (!ctx) { finish(); return; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cards = rects.map(({ el, r }, i) => {
        const delay = i * cfg.stagger;
        el.style.opacity = '0';
        el.style.clipPath = 'inset(16% 9% 16% 9% round 4%)';
        return { el, r, delay, centerX: r.left + r.width / 2 };
      });

      const totalDelay = (cards.length - 1) * cfg.stagger;
      const cardDuration = Math.max(650, cfg.duration - totalDelay);
      const rand = rng(20270101);
      particles = [];
      cards.forEach((card, ci) => {
        const { r, centerX, delay } = card;
        const sideBias = centerX < W * .42 ? -1 : centerX > W * .58 ? 1 : 0;
        const perimeter = 2 * (r.width + r.height);
        for (let i = 0; i < perCard; i++) {
          const edge = rand() < .62;
          let tx, ty;
          if (edge) {
            let d = rand() * perimeter;
            if (d < r.width) { tx = r.left + d; ty = r.top; }
            else if ((d -= r.width) < r.height) { tx = r.right; ty = r.top + d; }
            else if ((d -= r.height) < r.width) { tx = r.right - d; ty = r.bottom; }
            else { d -= r.width; tx = r.left; ty = r.bottom - d; }
          } else {
            tx = r.left + 6 + rand() * Math.max(1, r.width - 12);
            ty = r.top + 6 + rand() * Math.max(1, r.height - 12);
          }
          const fromLeft = sideBias === 0 ? rand() < .5 : sideBias < 0;
          const sx = fromLeft ? -cfg.edgeInset - rand() * 55 : W + cfg.edgeInset + rand() * 55;
          const sy = Math.max(-30, Math.min(H + 30, ty + (rand() - .5) * Math.min(H, r.height * 1.3)));
          const sign = fromLeft ? 1 : -1;
          const cx = (sx + tx) / 2 + sign * (cfg.curve * (.4 + rand()));
          const cy = (sy + ty) / 2 + (rand() - .5) * cfg.curve * 2.2;
          particles.push({
            sx, sy, cx, cy, tx, ty,
            delay: delay + rand() * 110,
            duration: cardDuration * (.74 + rand() * .22),
            radius: cfg.particleRadius[0] + rand() * (cfg.particleRadius[1] - cfg.particleRadius[0]),
            color: cfg.colors[Math.floor(rand() * cfg.colors.length)],
            alpha: .32 + rand() * .62,
            card: ci
          });
        }
      });

      const started = performance.now();
      const frame = (now) => {
        if (done) return;
        const t = now - started;
        ctx.clearRect(0, 0, W, H);
        for (const { el, delay } of cards) {
          const u = Math.max(0, Math.min(1, (t - delay) / cardDuration));
          const reveal = easeOut(Math.max(0, Math.min(1, (u - cfg.surfaceStart) / (cfg.surfaceEnd - cfg.surfaceStart))));
          el.style.opacity = String(reveal.toFixed(3));
          const inset = (1 - reveal) * 16;
          el.style.clipPath = `inset(${inset.toFixed(1)}% ${(inset * .55).toFixed(1)}% ${inset.toFixed(1)}% ${(inset * .55).toFixed(1)}% round 4%)`;
        }
        for (const p of particles) {
          const u = (t - p.delay) / p.duration;
          if (u <= 0 || u >= 1) continue;
          const e = easeInOut(u);
          const inv = 1 - e;
          const x = inv * inv * p.sx + 2 * inv * e * p.cx + e * e * p.tx;
          const y = inv * inv * p.sy + 2 * inv * e * p.cy + e * e * p.ty;
          const fadeIn = Math.min(1, u / .12);
          const fadeOut = u > cfg.dissolveStart ? Math.max(0, 1 - (u - cfg.dissolveStart) / (1 - cfg.dissolveStart)) : 1;
          ctx.globalAlpha = p.alpha * fadeIn * fadeOut;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(x, y, p.radius, 0, 6.2832);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        if (t >= cfg.duration) finish();
        else raf = requestAnimationFrame(frame);
      };
      addEventListener('pointerdown', abort, { passive: true });
      addEventListener('wheel', abort, { passive: true });
      addEventListener('keydown', onKey, { passive: true });
      addEventListener('resize', abort, { passive: true });
      document.addEventListener('visibilitychange', abort);
      raf = requestAnimationFrame(frame);
    } catch {
      finish(); // never block the original website
    }
  }

  // Remove listeners on completion via finish override wrapper.
  const originalFinish = finish;
  finish = () => {
    removeEventListener('pointerdown', abort);
    removeEventListener('wheel', abort);
    removeEventListener('keydown', onKey);
    removeEventListener('resize', abort);
    document.removeEventListener('visibilitychange', abort);
    originalFinish();
  };

  return { start, finish };
}
