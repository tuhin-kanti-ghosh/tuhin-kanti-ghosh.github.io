import { escapeHtml, isHttpUrl, isSafeAssetPath, safeDate } from './lib/util.js';

export function writingDetails(item) {
  const parts = [];
  if (item.date) parts.push(`<small>Published ${escapeHtml(safeDate(item.date))}${item.readingTime ? ` · ${escapeHtml(String(item.readingTime))} min read` : ''}</small>`);
  else if (item.readingTime) parts.push(`<small>${escapeHtml(String(item.readingTime))} min read</small>`);
  if (item.author) parts.push(`<small>By ${escapeHtml(item.author)}</small>`);
  if (item.cover && (isSafeAssetPath(item.cover) || isHttpUrl(item.cover))) {
    parts.push(`<img class="articleCover" loading="lazy" alt="" src="${escapeHtml(item.cover)}">`);
  }
  if (item.categories?.length || item.tags?.length) {
    parts.push(`<div class="tags">${[...(item.categories || []), ...(item.tags || [])].map((t) => `<span>${escapeHtml(t)}</span>`).join('')}</div>`);
  }
  const url = item.canonicalUrl || (item.source === 'medium' ? 'https://medium.com/@tkantighosh4' : '');
  if (isHttpUrl(url)) parts.push(`<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${item.source === 'medium' ? 'Read on Medium' : 'Read more'} ↗</a>`);
  return parts.join('');
}
