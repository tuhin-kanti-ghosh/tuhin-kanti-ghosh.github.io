import { escapeHtml } from './lib/util.js';
import { motion } from './animations.js';

export function renderContactCard(shelf, { contact, profile, status }) {
  const panel = document.createElement('section');
  panel.id = 'contactCard';
  panel.setAttribute('aria-labelledby', 'contactTitle');
  const arrow = '<svg class="arrowIcon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M3 17 17 3M4 3h13v13"/></svg>';
  const copyIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 8V6q0-3-3-3H6Q3 3 3 6v6q0 3 3 3h2"/></svg>';
  const links = contact.map((row) => {
    const email = Boolean(row.email) && String(row.url || '').startsWith('mailto:');
    const label = row.name || row.id;
    const url = row.url || '#';
    const iconId = String(row.icon || '').startsWith('link-') ? row.icon : 'link-' + (row.icon || label.toLowerCase());
    const icon = /^[a-z0-9-]+$/i.test(iconId)
      ? `<svg class="logo" aria-hidden="true"><use href="#${escapeHtml(iconId)}"/></svg>`
      : (row.customSvg || `<svg class="logo" aria-hidden="true"><use href="#link-${escapeHtml(label.toLowerCase())}"/></svg>`);
    return `<div class="line"><a href="${escapeHtml(url)}"${row.external === false && !url.startsWith('mailto:') ? '' : email ? '' : ' target="_blank" rel="noopener noreferrer"'} aria-label="${escapeHtml(label)}${email ? ': ' + escapeHtml(row.email) : ''}">${icon}<span>${escapeHtml(label)}${email ? `<small>${escapeHtml(row.email)}</small>` : ''}</span>${arrow}</a>${email && row.copyable !== false ? `<button class="copyEmail" aria-label="Copy ${escapeHtml(label)} address" title="Copy ${escapeHtml(label)} address" type="button">${copyIcon}</button>` : ''}</div>`;
  }).join('');
  const photo = profile?.photo || profile?.portraitArt || 'art/tuhin.webp';
  panel.innerHTML = `<div class="photo"><img src="${escapeHtml(photo)}" alt="Red pixel portrait of ${escapeHtml(profile?.displayName || 'Tuhin Kanti Ghosh')}" draggable="false"></div><div class="directory"><h1 id="contactTitle">Contact</h1>${links}</div>`;
  shelf.append(panel);

  const btn = panel.querySelector('.copyEmail');
  if (btn) {
    const email = contact.find((c) => c.copyable !== false && c.email)?.email || '';
    const icon = btn.innerHTML;
    let timer;
    btn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(email);
        btn.textContent = 'Copied';
        if (status) status.textContent = 'Email address copied';
        clearTimeout(timer);
        timer = setTimeout(() => { btn.innerHTML = icon; }, 1700);
      } catch {
        const small = panel.querySelector('small');
        if (small) {
          const range = document.createRange();
          range.selectNodeContents(small);
          const sel = window.getSelection();
          sel.removeAllRanges(); sel.addRange(range);
        }
        if (status) status.textContent = 'Email selected for copying';
      }
    };
  }
  if (!motion.matches) panel.animate([{ opacity: 0, transform: 'translateY(15px)' }, { opacity: 1, transform: 'none' }], { duration: 360, easing: 'ease-out' });
}
