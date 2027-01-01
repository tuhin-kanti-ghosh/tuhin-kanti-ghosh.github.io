// Pure data transforms. No DOM, no network. Shared by the frontend, scripts and tests.
import { escapeHtml, hash32, isHttpUrl, isSafeAssetPath, pad2, sortByOrder } from './util.js';

export const TYPES = ['All', 'Projects', 'Contact', 'Writing', 'Info', 'Skills', 'Certifications'];
export const TYPE = { PROJECTS: 1, CONTACT: 2, WRITING: 3, INFO: 4, SKILLS: 5, CERTS: 6 };
export const COLOR_ARTS = ['red', 'coral', 'tan', 'blue2', 'lime', 'ink'];
export const GENERATED_ARTS = ['ink', 'coral', 'lime', 'tan', 'blue2'];
export const MAX_SKILLS_PER_SHEET = 9;

export const DEFAULT_WORK_ORDER = [
  'info:about', 'project:cluster-observer', 'writing:evidence', 'project:keryx',
  'project:rustsec-suite', 'info:activity', 'project:LidKeep', 'writing:sleep',
  'project:rust-read', 'info:toolkit', 'info:grc', 'info:archive'
];

const PROFILE_EXCLUDED = (profile) => {
  const user = String(profile?.githubUsername || 'tuhin-kanti-ghosh').toLowerCase();
  return new Set([user, user + '.github.io']);
};

function normalizeUrl(url) {
  return String(url || '').trim().toLowerCase().replace(/[?#].*$/, '').replace(/\/+$/, '');
}

function getOverrides(projectsData) {
  if (!projectsData) return {};
  if (projectsData.overrides && typeof projectsData.overrides === 'object') return projectsData.overrides;
  if (Array.isArray(projectsData.projects)) {
    return Object.fromEntries(projectsData.projects.map((p) => [String(p.repoId || p.repoName), p]));
  }
  return {};
}

export function coverFor(item) {
  const override = item.override || {};
  const art = override.art || (item.repoId ? GENERATED_ARTS[hash32(String(item.repoId)) % GENERATED_ARTS.length] : 'ink');
  return {
    art,
    color: COLOR_ARTS.includes(art),
    artwork: override.artwork || item.cover || '',
    backgroundColor: override.backgroundColor || '',
    title: String(item.title || item.name || 'Project'),
    lang: item.lang || 'GitHub',
    typeName: TYPES[item.type ?? TYPE.PROJECTS] || 'Projects'
  };
}

export function mergeProjects(reposData, projectsData, settings = {}, profile = {}) {
  const repos = Array.isArray(reposData?.repos) ? reposData.repos : [];
  const overrides = getOverrides(projectsData);
  const excludedNames = PROFILE_EXCLUDED(profile);
  const hiddenTopics = new Set((settings.projects?.hiddenTopics || ['hidden', 'hide-from-site']).map((t) => String(t).toLowerCase()));
  const orderTopics = (settings.projects?.orderTopics || ['featured', 'portfolio']).map((t) => String(t).toLowerCase());
  const maxVisible = Number(settings.projects?.maxVisibleRepos || 100);
  const seen = new Set();
  const items = [];

  for (const repo of repos) {
    const name = String(repo?.name || '');
    const id = String(repo?.id ?? repo?.repoId ?? '');
    if (!/^[a-z0-9_.-]+$/i.test(name) || excludedNames.has(name.toLowerCase())) continue;
    const byName = Object.values(overrides).find((o) => String(o?.repoName || '').toLowerCase() === name.toLowerCase());
    const override = overrides[id] || overrides[name] || byName || {};
    const topics = Array.isArray(repo.topics) ? repo.topics : Array.isArray(override.topics) ? override.topics : [];
    const lowerTopics = topics.map((t) => String(t).toLowerCase());
    const explicitlyIncluded = override.include === true;
    const explicitlyHidden = override.hidden === true || override.visible === false;
    if (explicitlyHidden) continue;
    if (!explicitlyIncluded) {
      if (repo.private === true || repo.archived === true || repo.fork === true) continue;
      if (lowerTopics.some((t) => hiddenTopics.has(t))) continue;
    } else if (repo.private === true || excludedNames.has(name.toLowerCase())) {
      continue;
    }
    if (seen.has(name)) continue;
    seen.add(name);

    const cover = coverFor({ repoId: id || name, title: override.displayTitle || name, lang: repo.language || override.language || 'GitHub', override });
    const title = override.displayTitle || name;
    const lead = override.lead || repo.description || 'Open-source work on GitHub.';
    const body = override.description || '';
    const stars = Number(repo.stars ?? repo.stargazerCount ?? 0);
    const forks = Number(repo.forks ?? 0);
    const metrics = `${stars} stars · ${forks} forks`;
    const pinned = override.pinned === true || (Number.isFinite(override.customOrder) && override.customOrder < 100);
    const featured = override.featured === true || lowerTopics.includes('featured');
    const portfolio = lowerTopics.includes('portfolio');
    const pushedAt = repo.pushedAt || repo.updatedAt || '';

    items.push({
      id: name, type: TYPE.PROJECTS, repo: name, repoId: id || name,
      title, lead, body, lang: repo.language || override.language || 'GitHub',
      metrics, stars, forks, topics, pushedAt, updatedAt: repo.updatedAt || '',
      createdAt: repo.createdAt || '', license: repo.license || '',
      latestRelease: repo.latestRelease || null, homepage: override.demoUrl || repo.homepage || '',
      url: repo.url || `https://github.com/${profile.githubUsername || 'tuhin-kanti-ghosh'}/${name}`,
      art: cover.art, coverColor: cover.color, coverArtwork: cover.artwork,
      backgroundColor: cover.backgroundColor, override,
      stack: override.stack || [], status: override.status || '', intro: override.intro || '',
      caseStudy: override.caseStudy || '', architecture: override.architecture || '',
      screenshots: override.screenshots || [], demoUrl: override.demoUrl || '',
      docsUrl: override.docsUrl || '', benchmarks: override.benchmarks || [],
      featuredPosition: override.featuredPosition, customOrder: override.customOrder,
      pinned, featured, portfolio, topicRank: orderTopics.findIndex((t) => lowerTopics.includes(t))
    });
  }

  const rank = (p) => p.pinned ? 0 : p.featured ? 1 : p.topicRank >= 0 ? 2 + p.topicRank : 3 + orderTopics.length;
  items.sort((a, b) => {
    const ra = rank(a), rb = rank(b);
    if (ra !== rb) return ra - rb;
    const ca = Number.isFinite(a.customOrder) ? a.customOrder : 1e6;
    const cb = Number.isFinite(b.customOrder) ? b.customOrder : 1e6;
    if (ca !== cb) return ca - cb;
    const fa = Number.isFinite(a.featuredPosition) ? a.featuredPosition : 1e6;
    const fb = Number.isFinite(b.featuredPosition) ? b.featuredPosition : 1e6;
    if (fa !== fb) return fa - fb;
    if (a.pushedAt !== b.pushedAt) return String(b.pushedAt).localeCompare(String(a.pushedAt));
    return a.title.localeCompare(b.title);
  });
  return items.slice(0, maxVisible);
}

export function groupSkills(skillsData, settings = {}) {
  const categories = sortByOrder((skillsData?.categories || []).filter((c) => c.visible !== false));
  const order = settings.skillCategoryOrder || [];
  categories.sort((a, b) => {
    const ai = order.indexOf(a.id), bi = order.indexOf(b.id);
    return (ai < 0 ? 1e6 + (a.order ?? 0) : ai) - (bi < 0 ? 1e6 + (b.order ?? 0) : bi);
  });
  const skills = sortByOrder((skillsData?.skills || []).filter((s) => s.visible !== false));
  const sheets = [];
  for (const cat of categories) {
    const own = skills.filter((s) => s.categoryId === cat.id);
    if (!own.length) continue;
    const chunks = [];
    for (let i = 0; i < own.length; i += MAX_SKILLS_PER_SHEET) chunks.push(own.slice(i, i + MAX_SKILLS_PER_SHEET));
    chunks.forEach((list, idx) => {
      const name = chunks.length > 1 ? `${cat.name} — ${pad2(idx + 1)}/${pad2(chunks.length)}` : cat.name;
      sheets.push({
        id: `${cat.id}${chunks.length > 1 ? `-${idx + 1}` : ''}`,
        name, categoryId: cat.id, categoryName: cat.name,
        background: cat.background || '#131416', foreground: cat.foreground || '#fff',
        skills: list
      });
    });
  }
  return sheets;
}

export function buildCertifications(certsData, settings = {}) {
  const list = (certsData?.certifications || []).filter((c) => c.visible !== false);
  const rank = { completed: 0, 'in-progress': 1, upcoming: 2 };
  const sort = settings.certificationSort || certsData?.settings?.defaultSort || 'manual';
  const sorted = sort === 'manual' ? sortByOrder(list) : [...list].sort((a, b) => (rank[a.status] ?? 3) - (rank[b.status] ?? 3) || (a.order ?? 0) - (b.order ?? 0));
  if (!sorted.length) {
    return [{ id: 'upcoming', name: '', status: 'upcoming', background: '#fffaf0', foreground: '#1d2bbc', cert: null }];
  }
  return sorted.map((cert) => ({
    id: cert.id || 'cert', name: cert.title || cert.name || '', status: cert.status || 'upcoming',
    background: cert.background || '#fffaf0', foreground: cert.foreground || '#1d2bbc', cert
  }));
}

export function mergeWriting(manualData, generatedData, settings = {}) {
  const manual = Array.isArray(manualData?.articles) ? manualData.articles : [];
  const generated = Array.isArray(generatedData?.articles) ? generatedData.articles : [];
  const hiddenUrls = new Set(manual.filter((a) => a.hidden).map((a) => normalizeUrl(a.canonicalUrl)));
  const hiddenIds = new Set(manual.filter((a) => a.hidden).map((a) => String(a.feedId || a.id)));
  const seenUrls = new Set(manual.map((a) => normalizeUrl(a.canonicalUrl)).filter(Boolean));
  const seenIds = new Set(manual.map((a) => String(a.feedId || a.id)).filter(Boolean));
  const out = manual.filter((a) => !a.hidden).map((a, i) => ({ ...a, source: 'manual', _i: i }));

  for (const item of generated) {
    const key = normalizeUrl(item.canonicalUrl || item.link || item.url);
    const fid = String(item.feedId || item.id || key);
    if ((key && hiddenUrls.has(key)) || hiddenIds.has(fid)) continue;
    if ((key && seenUrls.has(key)) || (fid && seenIds.has(fid))) continue;
    if (key) seenUrls.add(key);
    if (fid) seenIds.add(fid);
    const cover = item.cover && (isHttpUrl(item.cover) && /^https:\/\/miro\.medium\.com\//.test(item.cover) || isSafeAssetPath(item.cover)) ? item.cover : '';
    out.push({
      id: fid, feedId: fid, title: item.title || 'Untitled', type: TYPE.WRITING,
      art: 'paper', lead: item.excerpt || item.description || '', body: '',
      canonicalUrl: item.canonicalUrl || item.link || item.url || '',
      source: 'medium', pinned: false, hidden: false, date: item.date || item.pubDate || '',
      categories: item.categories || [], tags: item.tags || [], author: item.author || '',
      readingTime: item.readingTime ?? null, cover, _i: out.length
    });
  }

  out.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    const da = Date.parse(a.date || '') || 0, db = Date.parse(b.date || '') || 0;
    if (da !== db) return db - da;
    return (a._i ?? 0) - (b._i ?? 0);
  });
  return out.map(({ _i, ...rest }) => rest);
}

export function buildContact(contactData, settings = {}) {
  const order = settings.contact?.order || [];
  const rows = (contactData?.platforms || []).filter((p) => p.enabled !== false);
  return sortByOrder(rows).filter((p) => String(p.url || '').trim() || settings.contact?.showEmpty === true).sort((a, b) => {
    const ai = order.indexOf(a.id), bi = order.indexOf(b.id);
    return (ai < 0 ? 1e6 + (a.order ?? 0) : ai) - (bi < 0 ? 1e6 + (b.order ?? 0) : bi);
  }).map((p) => ({
    ...p,
    icon: p.icon || `link-${String(p.name || p.id).toLowerCase()}`,
    email: p.email || (String(p.url || '').startsWith('mailto:') ? p.url.slice(7) : '')
  }));
}

export function buildWork({ profile = {}, projects = [], writing = [], info = [], settings = {} }) {
  const byId = new Map();
  const add = (card) => { if (card && !byId.has(card.id)) byId.set(card.id, card); };
  const about = {
    id: 'about', type: TYPE.INFO, art: 'chrome',
    title: profile.displayName || profile.fullName || 'Tuhin Kanti Ghosh',
    lead: profile.shortBio || '', body: profile.detailedBio || '',
    profile
  };
  add(about);
  for (const p of projects) add(p);
  for (const a of writing) add({
    id: a.id, type: TYPE.WRITING, art: a.art || 'paper', title: a.title || 'Untitled',
    lead: a.lead || '', body: a.body || '', repo: a.repo || '',
    canonicalUrl: a.canonicalUrl || '', date: a.date || '', cover: a.cover || '',
    categories: a.categories || [], tags: a.tags || [], author: a.author || '',
    readingTime: a.readingTime ?? null, source: a.source || 'manual'
  });
  for (const i of info) add({ ...i, type: Number.isFinite(i.type) ? i.type : TYPE.INFO });

  const order = Array.isArray(settings.workOrder) && settings.workOrder.length ? settings.workOrder : DEFAULT_WORK_ORDER;
  const out = [];
  for (const key of order) {
    const [kind, ...rest] = String(key).split(':');
    const id = rest.join(':');
    const prefixed = kind === 'info' ? 'info:' + id : kind === 'project' ? 'project:' + id : kind === 'writing' ? 'writing:' + id : null;
    if (!prefixed) continue;
    if (prefixed === 'info:about') { add(about); }
    const card = byId.get(id);
    if (card && !out.includes(card)) out.push(card);
  }
  // Auto-append visible content not explicitly ordered; archive stays last.
  const rest = [...projects, ...Array.from(byId.values()).filter((c) => c.type === TYPE.WRITING), ...info]
    .map((c) => byId.get(c?.id) || c)
    .filter((c) => c && c.id !== 'about' && !out.includes(c));
  const archives = rest.filter((c) => c.id === 'archive');
  const normal = rest.filter((c) => c.id !== 'archive');
  out.push(...normal, ...archives);
  return out;
}

export function statsModel(stats) {
  const s = stats?.stats || {};
  const keys = [
    ['contributions', 'Contributions'], ['commits', 'Commits'], ['prsOpened', 'PRs opened'],
    ['prsMerged', 'PRs merged'], ['issuesOpened', 'Issues opened'], ['issuesClosed', 'Issues closed'],
    ['starsEarned', 'Stars earned'], ['stars', 'Stars received'], ['forksReceived', 'Forks received'],
    ['followers', 'Followers'], ['following', 'Following'], ['publicRepos', 'Public repos'],
    ['currentStreak', 'Current streak'], ['longestStreak', 'Longest streak']
  ];
  const counts = keys.filter(([k]) => Number.isFinite(s[k])).map(([key, label]) => ({ key, label, value: s[key] }));
  return {
    generatedAt: stats?.generatedAt || null,
    username: stats?.username || 'tuhin-kanti-ghosh',
    counts,
    monthly: Array.isArray(stats?.monthly) ? stats.monthly : null,
    weekly: Array.isArray(stats?.weekly) ? stats.weekly : null,
    calendar: Array.isArray(stats?.calendar) ? stats.calendar : null,
    languages: Array.isArray(stats?.languages) ? stats.languages : null,
    topRepos: Array.isArray(stats?.topRepos) ? stats.topRepos : null,
    recentActivity: Array.isArray(stats?.recentActivity) ? stats.recentActivity : null,
    coverage: stats?.coverage || null,
    range: stats?.range || null,
    streakNote: stats?.streakNote || ''
  };
}

export function renderCoverHtml(item, cover = coverFor(item)) {
  const title = escapeHtml(cover.title);
  let html = '';
  switch (cover.artwork) {
    case 'chrome':
      html = '<video autoplay muted playsinline loop preload="auto" poster="art/t.png" src="art/monogram.mp4"></video>';
      break;
  }
  if (!html) switch (cover.art) {
    case 'chrome': html = '<video autoplay muted playsinline loop preload="auto" poster="art/t.png" src="art/monogram.mp4"></video>'; break;
    case 'cloud': html = '<img alt="" draggable="false" src="art/cloud.webp"><strong>observer</strong>'; break;
    case 'paper': html = '<span>What counts as<br>evidence? ✳ Look at the<br>details. Read the page.<br>Trace the source.<br>What do you<br>really know?</span><i>※</i>'; break;
    case 'blue': html = '<strong>KERYX</strong><span>Web signals</span>'; break;
    case 'lid': html = '<img alt="" draggable="false" src="art/lid.webp"><strong>LidKeep</strong>'; break;
    case 'night': html = '<img alt="" draggable="false" src="art/sky.webp"><strong>Rust Read</strong>'; break;
    default: {
      const size = Math.min(14, Math.max(6, 105 / (cover.title.length || 1)));
      const style = cover.backgroundColor ? ` style="background:${escapeHtml(cover.backgroundColor)}"` : '';
      html = `<em>${escapeHtml(cover.typeName)}</em><strong style="font-size:${size}cqw">${title}</strong><span>${escapeHtml(cover.lang || 'Tuhin')}</span>`;
      return `<div class="cover ${escapeHtml(cover.art)}${cover.color ? ' color' : ''}"${style} aria-hidden="true">${html}</div>`;
    }
  }
  if (cover.artwork && isSafeAssetPath(cover.artwork)) {
    html = `<img alt="" draggable="false" src="${escapeHtml(cover.artwork)}">`;
  }
  const style = cover.backgroundColor ? ` style="background:${escapeHtml(cover.backgroundColor)}"` : '';
  return `<div class="cover ${escapeHtml(cover.art)}${cover.color ? ' color' : ''}"${style} aria-hidden="true">${html}</div>`;
}
