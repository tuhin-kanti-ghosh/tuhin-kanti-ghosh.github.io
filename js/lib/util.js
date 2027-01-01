// Pure helpers shared by the browser app and Node automation/tests.

export const escapeHtml = (value) =>
  String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');

export const mod = (a, n) => n ? ((a % n) + n) % n : 0;
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const uniq = (list) => [...new Set(list)];

export function hash32(text) {
  let h = 2166136261;
  for (const ch of String(text)) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function safeDate(value, locale = 'en-GB') {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function isHttpUrl(value) {
  if (typeof value !== 'string' || !value) return false;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeAssetPath(value) {
  if (typeof value !== 'string') return false;
  const clean = value.trim();
  return /^(art|assets)\/[A-Za-z0-9][A-Za-z0-9._\/-]*\.(webp|png|jpe?g|gif|svg|mp4|woff2?|pdf)$/i.test(clean)
    && !clean.includes('..') && !clean.startsWith('//');
}

export function isValidUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const v = value.trim();
  return v.startsWith('mailto:') || v.startsWith('#') || isHttpUrl(v) || isSafeAssetPath(v);
}

export function sortByOrder(list, key = 'order') {
  return list.map((item, i) => ({ item, i })).sort((a, b) => {
    const ao = Number.isFinite(a.item[key]) ? a.item[key] : 1e6 + a.i;
    const bo = Number.isFinite(b.item[key]) ? b.item[key] : 1e6 + b.i;
    return ao - bo || a.i - b.i;
  }).map(({ item }) => item);
}

export const pad2 = (n) => String(n).padStart(2, '0');

export function safeJsonParse(text, fallback = null) {
  try { return JSON.parse(text); } catch { return fallback; }
}

export function counterValue(from, to, t) {
  const p = clamp(t, 0, 1);
  const eased = 1 - Math.pow(1 - p, 3);
  return p === 1 ? to : Math.round(from + (to - from) * eased);
}
