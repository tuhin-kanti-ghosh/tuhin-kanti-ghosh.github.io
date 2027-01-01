import { fetchWithRetry } from './http.mjs';

const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
const decode = (s) => String(s || '')
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>')
  .replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&apos;', "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, 'i'));
  return m ? m[1].trim() : '';
};
const tags = (xml, name) => [...xml.matchAll(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, 'gi'))]
  .map((m) => decode(m[1])).filter(Boolean);
const canonical = (link) => {
  try {
    const u = new URL(link);
    for (const k of [...u.searchParams.keys()]) if (/^source$/i.test(k) || /^utm_/i.test(k)) u.searchParams.delete(k);
    return u.toString();
  } catch { return link; }
};
const attr = (block, key) => {
  const m = block.match(new RegExp(`${key}\\s*=\\s*["']([^"']+)["']`, 'i'));
  return m ? m[1] : '';
};

export function parseRss(xml) {
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].map(([, block]) => {
    const title = decode(tag(block, 'title'));
    const link = canonical(decode(tag(block, 'link')));
    const feedId = decode(tag(block, 'guid')) || link;
    const dateRaw = decode(tag(block, 'pubDate'));
    const date = dateRaw && !Number.isNaN(Date.parse(dateRaw)) ? new Date(dateRaw).toISOString() : '';
    const content = tag(block, 'content:encoded') || tag(block, 'description');
    const excerpt = decode(tag(block, 'description')).slice(0, 320);
    const author = decode(tag(block, 'dc:creator')) || decode(tag(block, 'author'));
    const media = block.match(/<media:content\b[^>]*>/i)?.[0] || block.match(/<enclosure\b[^>]*>/i)?.[0] || '';
    const rawCover = attr(media, 'url');
    const cover = /^https:\/\/miro\.medium\.com\//.test(rawCover) ? rawCover : '';
    const words = decode(content).split(/\s+/).filter(Boolean).length;
    return {
      feedId, title, canonicalUrl: link, excerpt, date,
      categories: tags(block, 'category'), tags: tags(block, 'category'),
      author, readingTime: words ? Math.max(1, Math.round(words / 220)) : null, cover
    };
  }).filter((a) => a.title && a.canonicalUrl);
  return items;
}

export async function fetchMedium({ feedUrl = 'https://medium.com/feed/@tkantighosh4', previous = {}, preserveHistorical = true } = {}) {
  const res = await fetchWithRetry(feedUrl, { headers: { Accept: 'application/rss+xml, application/xml, text/xml', 'User-Agent': 'tuhin-portfolio-sync' }, timeoutMs: 15000 });
  if (typeof res.body !== 'string') throw new Error('Medium RSS returned no XML');
  const fresh = parseRss(res.body);
  const existing = preserveHistorical && Array.isArray(previous.articles) ? previous.articles : [];
  const key = (a) => String(a.canonicalUrl || a.link || a.feedId || a.id || '').toLowerCase().replace(/[?#].*$/, '').replace(/\/+$/, '');
  const byKey = new Map(existing.map((a) => [key(a), a]));
  for (const a of fresh) byKey.set(key(a), { ...a, id: a.feedId });
  const articles = [...byKey.values()].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  return { generatedAt: nowIso(), username: previous.username || 'tkantighosh4', feedUrl, articles };
}
