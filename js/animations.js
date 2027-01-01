import { clamp, counterValue } from './lib/util.js';

export const motion = matchMedia('(prefers-reduced-motion: reduce)');

export function syncVideos(root = document, modalOpen = false, deckContainsVideo = true) {
  root.querySelectorAll('video').forEach((v) => {
    v.muted = true;
    if (motion.matches || document.hidden || (modalOpen && deckContainsVideo)) v.pause();
    else v.play().catch(() => {});
  });
}

export function animateCounter(el, to, duration = 1100, delay = 0) {
  if (!el) return;
  const target = Number(to);
  if (!Number.isFinite(target)) { el.textContent = '—'; return; }
  const previous = Number(el.dataset.animatedValue ?? 0);
  const from = el.dataset.animatedValue === undefined ? 0 : previous;
  el.dataset.animatedValue = String(target);
  if (motion.matches) { el.textContent = String(target); return; }
  const total = clamp(duration + delay, 800, 1600);
  const start = performance.now() + delay;
  const step = (now) => {
    const t = clamp((now - start) / (total - delay), 0, 1);
    el.textContent = String(counterValue(from, target, t));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function observeCounters(root) {
  const items = [...root.querySelectorAll('[data-counter]')];
  if (!items.length) return;
  if (!('IntersectionObserver' in window) || motion.matches) {
    items.forEach((el, i) => animateCounter(el, el.dataset.counter, 900, i * 45));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const el = entry.target;
      io.unobserve(el);
      animateCounter(el, el.dataset.counter, 900 + Number(el.dataset.stagger || 0), Number(el.dataset.stagger || 0));
    });
  }, { threshold: 0.2 });
  items.forEach((el, i) => { el.dataset.stagger = String(Math.min(500, i * 55)); io.observe(el); });
}

export function animateBars(root) {
  const bars = [...root.querySelectorAll('[data-bar]')];
  if (!bars.length) return;
  const paint = () => bars.forEach((b) => b.style.setProperty('--bar-scale', '1'));
  if (motion.matches) { paint(); return; }
  requestAnimationFrame(() => requestAnimationFrame(paint));
}
