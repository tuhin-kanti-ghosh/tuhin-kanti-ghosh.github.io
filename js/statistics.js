import { escapeHtml, safeDate } from './lib/util.js';
import { statsModel } from './lib/model.js';

const anchor = (text, href) => `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(text)}</a>`;

export function activityDetails(rawStats, profile = {}) {
  const s = statsModel(rawStats);
  const gh = `https://github.com/${escapeHtml(s.username || profile.githubUsername || 'tuhin-kanti-ghosh')}`;
  const counts = s.counts.length
    ? `<div class="counts">${s.counts.map((c) => `<div><b data-counter="${escapeHtml(c.value)}">0</b>${escapeHtml(c.label)}</div>`).join('')}</div>`
    : '<p>Statistics are not available yet.</p>';
  const updated = s.generatedAt
    ? `<small>Updated ${escapeHtml(safeDate(s.generatedAt))} · timezone ${escapeHtml(s.range?.timezone || 'Asia/Kolkata')}</small>`
    : '<small>No stored snapshot yet.</small>';
  const parts = [counts, updated];
  if (s.coverage?.note) parts.push(`<small>${escapeHtml(s.coverage.note)}</small>`);

  if (s.monthly?.length) {
    const max = Math.max(1, ...s.monthly.map((m) => Number(m.contributions || m.commits || 0)));
    const bars = s.monthly.map((m, i) => {
      const val = Number(m.contributions || m.commits || 0);
      const h = Math.round((val / max) * 100);
      const label = escapeHtml(m.month || m.label || String(i + 1));
      return `<div class="chartBar" style="--h:${h}%" title="${label}: ${val}"><span style="--bar-scale:1"></span><em>${escapeHtml(label.slice(0, 3))}</em></div>`;
    }).join('');
    parts.push(`<h3 class="statHeading">Monthly contributions</h3><div class="chart" role="img" aria-label="Monthly contributions chart">${bars}</div>`);
  }
  if (s.calendar?.length) {
    const cells = s.calendar.flatMap((week, wi) => week.days
      ? week.days.map((d) => `<i title="${escapeHtml(d.date)}: ${Number(d.count || 0)} contributions" class="l${Math.min(4, Number(d.level || 0))}"></i>`).join('')
      : `<i title="${escapeHtml(week.date || '')}: ${Number(week.count || 0)}" class="l${Math.min(4, Number(week.level || 0))}"></i>`).join('');
    parts.push(`<h3 class="statHeading">Contribution activity</h3><div class="heatmap" role="img" aria-label="Contribution heatmap">${cells}</div>`);
  }
  if (s.streakNote) parts.push(`<small>${escapeHtml(s.streakNote)}</small>`);
  if (s.languages?.length) {
    const total = s.languages.reduce((n, l) => n + (Number(l.percent || 0) || 0), 0) || 1;
    parts.push(`<h3 class="statHeading">Top languages</h3><div class="langBars">${s.languages.slice(0, 8).map((l) => {
      const pct = Number(l.percent ?? ((Number(l.bytes || 0) / total) * 100)) || 0;
      return `<div class="langRow"><span>${escapeHtml(l.name)}</span><div class="bar"><i style="width:${Math.min(100, Math.max(0, pct))}%;background:${escapeHtml(l.color || '#ef4f24')}"></i></div><b>${Math.round(pct)}%</b></div>`;
    }).join('')}</div>`);
  }
  parts.push(anchor('GitHub profile', gh));
  return parts.join('');
}
