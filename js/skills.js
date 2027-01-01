import { escapeHtml, isHttpUrl } from './lib/util.js';

export function renderSkillCoverHtml(skill, background = '#131416') {
  const icon = skill.customSvg && /^<svg[\s\S]*<\/svg>$/.test(skill.customSvg)
    ? skill.customSvg
    : `<svg aria-hidden="true" style="color:${escapeHtml(skill.iconColor || '#ffffff')}"><use href="#tech-${escapeHtml(skill.iconId || 'sbom')}"/></svg>`;
  return `<div class="cover skillCover" style="background:${escapeHtml(background)}" aria-hidden="true">${icon}<strong>${escapeHtml(skill.name)}</strong></div>`;
}

export function skillDetails(skill, { projects = [] } = {}) {
  const parts = [];
  const status = skill.learningStatus ? `<small>Status: ${escapeHtml(skill.learningStatus)}</small>` : '';
  const meta = [skill.years ? `${escapeHtml(String(skill.years))} years` : '', skill.proficiency ? `Proficiency: ${escapeHtml(String(skill.proficiency))}` : ''].filter(Boolean).join(' · ');
  parts.push(status + (meta ? `<small>${meta}</small>` : ''));
  if (skill.shortDescription) parts.push(`<p>${escapeHtml(skill.shortDescription)}</p>`);
  if (skill.detailedDescription && skill.detailedDescription !== skill.shortDescription) parts.push(`<p>${escapeHtml(skill.detailedDescription)}</p>`);
  if (skill.howIUseIt && skill.howIUseIt !== skill.detailedDescription) parts.push(`<h3>How I use it</h3><p>${escapeHtml(skill.howIUseIt)}</p>`);
  if (skill.relatedProjects?.length) {
    const links = skill.relatedProjects.map((repo) => {
      const p = projects.find((x) => x.repo === repo || x.title === repo || x.id === repo);
      return p ? `<a href="https://github.com/tuhin-kanti-ghosh/${encodeURIComponent(p.repo || repo)}" target="_blank" rel="noopener noreferrer">${escapeHtml(p.title)} ↗</a>` : `<span>${escapeHtml(repo)}</span>`;
    }).join(' ');
    parts.push(`<h3>Related projects</h3><div class="tags">${links}</div>`);
  }
  if (isHttpUrl(skill.docsUrl)) parts.push(`<a href="${escapeHtml(skill.docsUrl)}" target="_blank" rel="noopener noreferrer">Documentation ↗</a>`);
  return parts.join('');
}
