// Original monochromatic ASCII focus field for empty white background space only.
import { ANIMATION_CONFIG } from './config.js';

const PROTECTED = '.tile, .sheet, #contactCard, #filters, .brand, #paging, dialog, #rack, a, button, h1, h2, h3, p, img, video, svg, .glyphs li';
const PROBE = '.tile, .sheet, #contactCard, #filters, .brand, #paging, dialog, #rack';

function hash(n) {
  n = (n ^ (n >>> 16)) >>> 0;
  n = Math.imul(n, 0x7feb352d) >>> 0;
  n = (n ^ (n >>> 15)) >>> 0;
  n = Math.imul(n, 0x846ca68b) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
const noise2 = (x, y) => hash(Math.imul(x, 374761393) + Math.imul(y, 668265263));

export function createAsciiBackground({ motion }) {
  const cfg = ANIMATION_CONFIG.ascii;
  let canvas = null, ctx = null, raf = 0, enabled = !motion.matches;
  let rects = [], W = 0, H = 0, cell = cfg.cell, radius = cfg.radius.desktop, dpr = 1;
  let targetAlpha = 0, alpha = 0, last = 0, bucket = 0;
  let px = -999, py = -999, vx = 0, vy = 0, speed = 0;
  let trail = [], lastTrail = 0, ro = null;
  let observing = false;

  function measure() {
    rects = [...document.querySelectorAll(PROBE)].map((el) => {
      const r = el.getBoundingClientRect();
      return { l: r.left - cfg.exclusionPadding, t: r.top - cfg.exclusionPadding,
        r: r.right + cfg.exclusionPadding, b: r.bottom + cfg.exclusionPadding };
    }).filter((r) => r.r > 0 && r.b > 0 && r.l < W && r.t < H);
  }

  function resize() {
    if (!canvas) return;
    const coarse = innerWidth < 700 || matchMedia('(pointer: coarse)').matches;
    W = innerWidth; H = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, coarse ? cfg.mobileDprCap : cfg.dprCap);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cell = coarse ? cfg.mobileCell : cfg.cell;
    radius = coarse ? (innerWidth < 520 ? cfg.radius.mobile : cfg.radius.tablet) : cfg.radius.desktop;
    measure();
  }

  function blocked(x, y) {
    if (x < 0 || y < 0 || x > W || y > H) return true;
    const el = document.elementFromPoint(x, y);
    if (el?.closest?.(PROTECTED)) return true;
    for (const r of rects) if (x >= r.l && x <= r.r && y >= r.t && y <= r.b) return true;
    return false;
  }

  function draw(now) {
    raf = 0;
    if (!enabled || !ctx) return;
    const dt = Math.min(64, now - last || 16); last = now;
    const k = 1 - Math.exp(-dt / (targetAlpha ? cfg.appear : cfg.dissolve));
    alpha += (targetAlpha - alpha) * k;
    if (Math.abs(targetAlpha - alpha) < .008 && !targetAlpha) {
      alpha = 0; ctx.clearRect(0, 0, W, H);
      trail = []; px = -999; py = -999;
      return; // loop stops completely while idle
    }
    const follow = 1 - Math.exp(-dt / cfg.smoothing);
    if (px < -500) { px = vx; py = vy; }
    else { px += (vx - px) * follow; py += (vy - py) * follow; }
    const nextBucket = Math.floor(now / (1000 / cfg.glyphHz));
    if (nextBucket !== bucket) bucket = nextBucket;
    trail = trail.filter((s) => now - s.t < cfg.trail);

    ctx.clearRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const stretch = 1 + Math.min(.22, speed / 3200);
    const dirX = speed > 20 ? Math.abs(vx - px) / (Math.abs(vx - px) + Math.abs(vy - py) + 1) : 0;
    const dirY = 1 - dirX;
    const maxR = radius * stretch + 12;
    const minX = Math.max(0, Math.floor((px - maxR) / cell)), maxX = Math.min(W, Math.ceil((px + maxR) / cell));
    const minY = Math.max(0, Math.floor((py - maxR) / cell)), maxY = Math.min(H, Math.ceil((py + maxR) / cell));

    for (let ix = minX; ix <= maxX; ix++) {
      for (let iy = minY; iy <= maxY; iy++) {
        const x = ix * cell + cell / 2, y = iy * cell + cell / 2;
        const dx = (x - px) / (stretch * (.72 + .28 * dirX));
        const dy = (y - py) / (stretch * (.72 + .28 * dirY));
        const organic = (noise2(ix + 17, iy + 31) - .5) * .30;
        const d = Math.hypot(dx, dy) / radius + organic;
        if (d >= 1) continue;
        let density, color, size, glyphs;
        if (d < cfg.core) {
          density = .95; color = '#111111'; size = 8; glyphs = cfg.coreGlyphs;
        } else if (d < cfg.middle) {
          const u = (d - cfg.core) / (cfg.middle - cfg.core);
          density = .68 - u * .32; color = '#333333'; size = 10; glyphs = cfg.midGlyphs;
        } else {
          const u = (d - cfg.middle) / (1 - cfg.middle);
          density = .32 * Math.pow(1 - u, 1.4); color = '#888888'; size = 11; glyphs = cfg.outerGlyphs;
        }
        const n = hash(Math.imul(ix, 73856093) ^ Math.imul(iy, 19349663) ^ Math.imul(bucket, 83492791));
        if (n > density) continue;
        const gi = Math.floor(hash(Math.imul(ix, 1274126177) + Math.imul(iy, 668265263) + bucket * 7919) * glyphs.length);
        let a = alpha * (d < cfg.core ? .9 : d < cfg.middle ? .62 : .38) * (1 - Math.max(0, d - .7) / .32);
        // Short velocity-sensitive wake from recent positions.
        for (let ti = 0; ti < trail.length; ti++) {
          const s = trail[ti];
          const age = (now - s.t) / cfg.trail;
          const td = Math.hypot(x - s.x, y - s.y) / (radius * .72);
          if (td < 1) a = Math.max(a, alpha * (1 - age) * .32 * (1 - td));
        }
        if (a <= .015) continue;
        ctx.globalAlpha = Math.min(.92, a);
        ctx.fillStyle = color;
        ctx.font = `500 ${size}px 'SFMono-Regular',Consolas,'Liberation Mono',monospace`;
        ctx.fillText(glyphs[gi], x, y);
      }
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(draw);
  }

  function wake() { if (!raf && (alpha > .005 || targetAlpha > 0)) raf = requestAnimationFrame(draw); }

  function onPointer(e) {
    if (!enabled || !canvas || e.pointerType === 'mouse' && e.buttons > 1) return;
    const x = e.clientX, y = e.clientY;
    if (blocked(x, y)) { targetAlpha = 0; wake(); return; }
    vx = x; vy = y;
    targetAlpha = 1;
    if (e.type !== 'pointermove' || performance.now() - lastTrail > 32) {
      trail.push({ x, y, t: performance.now() });
      if (trail.length > cfg.maxTrailSamples) trail.shift();
      lastTrail = performance.now();
    }
    speed = Math.hypot(vx - px, vy - py);
    wake();
  }
  function release() { targetAlpha = 0; wake(); }
  function onLeave(e) { if (!e.relatedTarget) release(); }
  function onVisibility() { if (document.hidden) release(); }

  function start() {
    if (!enabled || canvas) return;
    canvas = document.createElement('canvas');
    canvas.id = 'asciiCanvas';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.prepend(canvas);
    ctx = canvas.getContext('2d');
    if (!ctx) { canvas.remove(); canvas = null; enabled = false; return; }
    resize();
    addEventListener('pointermove', onPointer, { passive: true });
    addEventListener('pointerdown', onPointer, { passive: true });
    addEventListener('pointerup', release, { passive: true });
    addEventListener('pointercancel', release, { passive: true });
    addEventListener('pointerleave', onLeave, { passive: true });
    addEventListener('blur', release);
    addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    ro = new ResizeObserver(() => { resize(); });
    for (const sel of ['main', '#deck', '#shelf', '#filters', '.brand']) {
      const el = document.querySelector(sel);
      if (el) ro.observe(el);
    }
    observing = true;
  }

  function enable() {
    if (motion.matches) { enabled = false; canvas?.remove(); canvas = null; return; }
    enabled = true;
    start();
  }
  function destroy() {
    cancelAnimationFrame(raf); raf = 0;
    removeEventListener('pointermove', onPointer);
    removeEventListener('pointerdown', onPointer);
    removeEventListener('pointerup', release);
    removeEventListener('pointercancel', release);
    removeEventListener('pointerleave', onLeave);
    removeEventListener('blur', release);
    removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVisibility);
    ro?.disconnect(); ro = null; observing = false;
    canvas?.remove(); canvas = null; ctx = null;
  }

  return { enable, start, destroy, refresh: () => observing && measure(), isEnabled: () => enabled };
}
