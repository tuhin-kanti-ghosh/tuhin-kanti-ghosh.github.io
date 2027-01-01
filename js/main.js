import { loadAll } from './data-loader.js';
import {
  mergeProjects, groupSkills, buildCertifications, mergeWriting,
  buildContact, buildWork, statsModel
} from './lib/model.js';
import { state } from './state.js';
import { renderContactCard } from './contact.js';
import { renderDetails } from './details.js';
import { createNavigation } from './navigation.js';
import { initAnimations } from './animations/controller.js';
import { motion } from './animations.js';

function applyHead(settings, profile) {
  const title = settings.siteTitle || `${profile.displayName || 'Tuhin Kanti Ghosh'} — Selected work`;
  const desc = settings.seoDescription || '';
  const canonical = settings.social?.canonicalUrl || 'https://tuhin-kanti-ghosh.github.io/';
  const ogImage = settings.social?.ogImage || 'art/social-preview.png';
  document.title = title;
  document.querySelector('meta[name="description"]')?.setAttribute('content', desc);
  document.querySelector('link[rel="canonical"]')?.setAttribute('href', canonical);
  document.querySelector('meta[property="og:title"]')?.setAttribute('content', title);
  document.querySelector('meta[property="og:description"]')?.setAttribute('content', desc);
  document.querySelector('meta[property="og:url"]')?.setAttribute('content', canonical);
  document.querySelector('meta[property="og:image"]')?.setAttribute('content', new URL(ogImage, canonical).href);
  document.querySelector('meta[name="twitter:title"]')?.setAttribute('content', title);
  document.querySelector('meta[name="twitter:description"]')?.setAttribute('content', desc);
  document.querySelector('meta[name="twitter:image"]')?.setAttribute('content', new URL(ogImage, canonical).href);
  const brand = document.querySelector('.brand');
  if (brand) {
    brand.textContent = profile.signature || profile.displayName || 'Tuhin Kanti Ghosh';
    brand.setAttribute('aria-label', `${profile.displayName || 'Tuhin Kanti Ghosh'} — About me`);
  }
}

export async function boot() {
  const { raw, errors } = await loadAll();
  state.raw = raw;
  state.errors = errors;
  state.settings = raw['data/settings'] || {};
  state.profile = raw['data/profile'] || {};
  state.projects = mergeProjects(raw.repos, raw['data/projects'], state.settings, state.profile);
  state.skillSheets = groupSkills(raw['data/skills'], state.settings);
  state.skills = raw['data/skills']?.skills || [];
  state.certificationSheets = buildCertifications(raw['data/certifications'], state.settings);
  state.writing = mergeWriting(raw['data/writing'], raw['data/generated/medium'], state.settings);
  state.contact = buildContact(raw['data/contact'], state.settings);
  state.stats = statsModel(raw.stats);
  state.work = buildWork({
    profile: state.profile,
    projects: state.projects,
    writing: state.writing,
    info: raw['data/info']?.items || [],
    settings: state.settings
  });
  applyHead(state.settings, state.profile);

  let animations = null;
  const nav = createNavigation({
    onLayoutChange: () => animations?.refresh(),
    getWork: () => state.work,
    getSkillSheets: () => state.skillSheets,
    getCertSheets: () => state.certificationSheets,
    getStats: () => raw.stats,
    getContact: () => state.contact,
    getProfile: () => state.profile,
    getVisibleSections: () => state.settings.visibleSections || {},
    renderDetails,
    onShelfRender: (kind, shelf) => {
      if (kind === 'contact') renderContactCard(shelf, {
        contact: state.contact, profile: state.profile,
        status: document.getElementById('status')
      });
    }
  });
  nav.rebuild();
  nav.openLink();
  animations = initAnimations({ motion, onRelayout: () => nav.relayout() });
  return state;
}

if (!globalThis.__PORTFOLIO_NO_BOOT__) boot();
