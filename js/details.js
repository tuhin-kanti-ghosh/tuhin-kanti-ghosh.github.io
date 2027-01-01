import { escapeHtml, isHttpUrl } from './lib/util.js';
import { TYPE } from './lib/model.js';
import { observeCounters, animateBars } from './animations.js';
import { projectDetails } from './projects.js';
import { writingDetails } from './writing.js';
import { skillDetails } from './skills.js';
import { certDetails, bindCertViewer } from './certifications.js';
import { activityDetails } from './statistics.js';

const anchor = (text, href) => isHttpUrl(href)
  ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(text)}</a>` : '';

export function renderDetails(a, target, ctx) {
  const { stats, profile, collection, nav, status, projects = [], skills = [] } = ctx;
  let extra = '';
  if (a.type === TYPE.PROJECTS || a.repo) extra = projectDetails(a, { profile });
  if (a.type === TYPE.WRITING) extra = writingDetails(a);
  if (a.id === 'activity') extra = activityDetails(stats, profile);
  if (a.id === 'archive') extra = anchor('View all repositories', `https://github.com/${profile.githubUsername || 'tuhin-kanti-ghosh'}?tab=repositories`);
  if (a.id === 'about') {
    const p = profile || {};
    const lines = [];
    if (p.location) lines.push(`<small>Location: ${escapeHtml(p.location)}</small>`);
    if (p.availability) lines.push(`<small>${escapeHtml(p.availability)}</small>`);
    if (p.education?.degree) lines.push(`<small>${escapeHtml(p.education.degree)}${p.education.university ? ' · ' + escapeHtml(p.education.university) : ''}</small>`);
    if (p.specialization) lines.push(`<small>Specialization: ${escapeHtml(p.specialization)}</small>`);
    if (p.interests?.length) lines.push(`<h3>Interests</h3><div class="tags">${p.interests.map((x) => `<span>${escapeHtml(x)}</span>`).join('')}</div>`);
    if (p.currentlyLearning?.length) lines.push(`<h3>Currently learning</h3><div class="tags">${p.currentlyLearning.map((x) => `<span>${escapeHtml(x)}</span>`).join('')}</div>`);
    if (p.currentProjects?.length) lines.push(`<h3>Current projects</h3><div class="tags">${p.currentProjects.map((x) => `<span>${escapeHtml(x)}</span>`).join('')}</div>`);
    lines.push('<button id="aboutContact">Contact me ↗</button>');
    extra = lines.join('');
  }
  if (a.skill) extra = skillDetails(a.skill, { projects });
  if (a.cert) extra = certDetails(a.cert, { skills });

  target.innerHTML = `<h1 id="heading">${escapeHtml(a.title || 'Details')}</h1><p>${escapeHtml(a.lead || '')}</p>${a.body ? `<p>${escapeHtml(a.body)}</p>` : ''}${extra}`;
  if (a.id === 'about') {
    const btn = document.getElementById('aboutContact');
    btn.onclick = () => {
      const dialog = document.querySelector('dialog');
      dialog.close();
      [...nav.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Contact')?.click();
      document.querySelector('#contactCard a')?.focus({ preventScroll: true });
    };
  }
  observeCounters(target);
  animateBars(target);
  bindCertViewer(target);
}
