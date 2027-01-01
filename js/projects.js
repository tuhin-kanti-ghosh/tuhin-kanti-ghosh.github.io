import { escapeHtml, isHttpUrl, isSafeAssetPath } from './lib/util.js';

const anchor = (text, href) => isHttpUrl(href)
  ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(text)}</a>` : '';

export function projectDetails(item, { profile } = {}) {
  const gh = `https://github.com/${escapeHtml(profile?.githubUsername || 'tuhin-kanti-ghosh')}/${encodeURIComponent(item.repo || item.id)}`;
  const parts = [];
  if (item.lang || item.metrics) parts.push(`<small>${escapeHtml([item.lang, item.metrics].filter(Boolean).join(' · '))}</small>`);
  if (item.status) parts.push(`<small>Status: ${escapeHtml(item.status)}</small>`);
  if (item.stack?.length) parts.push(`<div class="tags">${item.stack.map((t) => `<span>${escapeHtml(t)}</span>`).join('')}</div>`);
  if (item.intro) parts.push(`<p>${escapeHtml(item.intro)}</p>`);
  if (item.caseStudy) parts.push(`<h3>Case study</h3><p>${escapeHtml(item.caseStudy)}</p>`);
  if (item.architecture) parts.push(`<h3>Architecture</h3><p>${escapeHtml(item.architecture)}</p>`);
  if (item.benchmarks?.length) {
    parts.push('<h3>Benchmarks</h3><ul class="plainList">' + item.benchmarks.map((b) =>
      `<li>${escapeHtml(typeof b === 'string' ? b : `${b.label || ''}: ${b.value ?? ''}`)}</li>`).join('') + '</ul>');
  }
  if (item.screenshots?.length) {
    const shots = item.screenshots.filter((p) => isSafeAssetPath(p));
    if (shots.length) parts.push('<div class="shots">' + shots.map((p) =>
      `<img loading="lazy" alt="${escapeHtml(item.title)} screenshot" src="${escapeHtml(p)}">`).join('') + '</div>');
  }
  parts.push(anchor('View on GitHub', gh));
  parts.push(anchor('Live demo', item.demoUrl || item.homepage));
  parts.push(anchor('Documentation', item.docsUrl));
  parts.push(anchor('Video', item.videoUrl));
  return parts.join('');
}
