// Native admin UI. Talks only to the localhost API with a per-session CSRF token.
const SECTIONS = [
  ['overview', 'Overview'], ['profile', 'Profile'], ['projects', 'Projects'],
  ['skills', 'Skills'], ['certifications', 'Certifications'], ['writing', 'Writing'],
  ['stats', 'GitHub Statistics'], ['contact', 'Contact'], ['assets', 'Assets'],
  ['settings', 'Website Settings'], ['preview', 'Preview'], ['history', 'Deployment History']
];
const DATA_FILES = ['profile', 'settings', 'skills', 'certifications', 'projects', 'writing', 'medium', 'contact', 'info', 'stats', 'repos'];
const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
let csrf = '', current = 'overview', cache = {}, selected = {}, iconIds = [], linkIds = [];

async function api(path, { method = 'GET', body, raw = false, headers = {} } = {}) {
  const h = { ...headers };
  if (method !== 'GET') h['X-CSRF-Token'] = csrf;
  if (body !== undefined && !raw) h['Content-Type'] = 'application/json';
  const res = await fetch(path, { method, headers: h, body: body === undefined ? undefined : (raw ? body : JSON.stringify(body)), credentials: 'same-origin' });
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : await res.text();
  if (!res.ok) { const err = new Error(data?.error || `HTTP ${res.status}`); err.data = data; throw err; }
  return data;
}
function toast(msg, isErr = false) {
  const el = $('#toast'); el.textContent = msg; el.className = 'show' + (isErr ? ' err' : '');
  clearTimeout(toast.t); toast.t = setTimeout(() => { el.className = ''; }, 3600);
}
function status(msg) { $('#status').textContent = msg; }
async function load(name, force = false) {
  if (!force && cache[name]) return cache[name];
  const data = await api(`/api/data/${name}`);
  cache[name] = data; return data;
}
async function save(name, obj) {
  try { await api(`/api/data/${name}`, { method: 'PUT', body: obj }); toast(`${name} saved`); status(`Saved ${name}`); return true; }
  catch (e) { toast(e.message + (e.data?.errors?.length ? `: ${e.data.errors[0].file} ${e.data.errors[0].message}` : ''), true); return false; }
}
function field(label, key, value, opts = {}) {
  const type = opts.type || 'string';
  const val = value ?? (type === 'bool' ? false : type === 'list' ? [] : type === 'json' ? '' : '');
  const id = `f-${key.replace(/[^a-z0-9]/gi, '_')}`;
  const common = `data-key="${esc(key)}" data-type="${esc(type)}" id="${esc(id)}"`;
  let input;
  if (type === 'bool') input = `<input type="checkbox" ${val ? 'checked' : ''} ${common}>`;
  else if (type === 'list') input = `<textarea ${common} rows="${opts.rows || 3}">${esc(Array.isArray(val) ? val.join('\n') : String(val))}</textarea>`;
  else if (type === 'json') input = `<textarea ${common} rows="4">${esc(typeof val === 'string' ? val : JSON.stringify(val, null, 2))}</textarea>`;
  else if (type === 'select') input = `<select ${common}>${(opts.options || []).map((o) => `<option value="${esc(o)}"${String(val) === String(o) ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  else if (type === 'textarea') input = `<textarea ${common} rows="${opts.rows || 4}">${esc(val)}</textarea>`;
  else if (type === 'number') input = `<input type="number" ${common} value="${esc(val)}" step="${opts.step || 'any'}">`;
  else input = `<input type="${opts.input || 'text'}" ${common} value="${esc(val)}" list="${opts.list ? esc(opts.list) : ''}" placeholder="${esc(opts.placeholder || '')}">`;
  return `<div class="field"><label for="${esc(id)}">${esc(label)}</label>${input}${opts.hint ? `<div class="muted">${esc(opts.hint)}</div>` : ''}</div>`;
}
function readForm(root) {
  const out = {};
  root.querySelectorAll('[data-key]').forEach((el) => {
    const key = el.dataset.key, type = el.dataset.type;
    let val;
    if (type === 'bool') val = el.checked;
    else if (type === 'number') val = el.value === '' ? null : Number(el.value);
    else if (type === 'list') val = el.value.split('\n').map((s) => s.trim()).filter(Boolean);
    else if (type === 'json') { try { val = el.value.trim() ? JSON.parse(el.value) : []; } catch (e) { throw new Error(`Invalid JSON in ${key}: ${e.message}`); } }
    else val = el.value;
    const parts = key.split('.');
    let obj = out;
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i], next = parts[i + 1];
      if (obj[part] === undefined) obj[part] = /^\d+$/.test(next) ? [] : {};
      obj = obj[part];
    }
    obj[parts[parts.length - 1]] = val;
  });
  return out;
}
function bind(root, event, selector, fn) {
  root.querySelectorAll(selector).forEach((el) => el.addEventListener(event, fn));
}
const btn = (label, action, cls = 'act', extra = '') => `<button type="button" class="${cls}" data-act="${esc(action)}" ${extra}>${esc(label)}</button>`;
function parseLines(value) { return String(value || '').split('\n').map((s) => s.trim()).filter(Boolean); }

async function initIcons() {
  const html = await fetch('/preview/index.html').then((r) => r.text());
  iconIds = [...new Set([...html.matchAll(/id="(tech-[a-z0-9-]+)"/g)].map((m) => m[1].slice(5)))].sort();
  linkIds = [...new Set([...html.matchAll(/id="(link-[a-z0-9-]+)"/g)].map((m) => m[1]))].sort();
}

/* ---------------- Overview ---------------- */
async function renderOverview(panel) {
  const o = await api('/api/overview');
  const v = o.validation;
  panel.innerHTML = `
   <div class="card"><h3>Status</h3><div class="row">
    <span class="badge ${v.ok ? 'ok' : 'err'}">${v.ok ? 'Data valid' : `${v.errors.length} errors`}</span>
    <span class="badge">${v.warnings.length} warnings</span>
    <span class="badge">${o.changes} pending changes</span>
    <span class="badge">${esc(o.branch)}</span>
   </div><p class="muted">Last commit ${esc(o.commit.hash || '—')} · ${esc(o.commit.subject || '')} · ${esc(o.commit.date || '')}</p>
   <div class="row">${btn('Sync GitHub & Medium', 'sync', 'pri')}${btn('Validate', 'validate')}${btn('Publish', 'goto-publish')}${btn('Open preview', 'goto-preview')}</div></div>
   <div class="grid">${Object.entries(o.counts).map(([k, n]) => `<div class="card"><h3>${esc(k)}</h3><div style="font:28px/1 monospace">${esc(n)}</div></div>`).join('')}</div>
   <div class="card"><h3>Errors</h3>${v.errors.length ? `<div class="errList">${v.errors.map((e) => `<div>${esc(e.file)}${e.path ? ':' + esc(e.path) : ''} — ${esc(e.message)}</div>`).join('')}</div>` : '<p class="muted">None.</p>'}</div>
   <div class="card"><h3>Warnings</h3>${v.warnings.length ? `<div class="muted">${v.warnings.map((e) => `<div>${esc(e.file)}${e.path ? ':' + esc(e.path) : ''} — ${esc(e.message)}</div>`).join('')}</div>` : '<p class="muted">None.</p>'}</div>`;
  bind(panel, 'click', '[data-act]', (e) => actions[e.currentTarget.dataset.act]?.());
}

/* ---------------- Profile ---------------- */
async function renderProfile(panel) {
  const d = await load('profile');
  panel.innerHTML = `<div class="card"><h3>Profile fields</h3><form id="profileForm"><div class="grid">
   ${field('Full name', 'fullName', d.fullName)}
   ${field('Display name', 'displayName', d.displayName)}
   ${field('Signature (brand)', 'signature', d.signature)}
   ${field('Headline', 'headline', d.headline)}
   ${field('Location', 'location', d.location)}
   ${field('Availability', 'availability', d.availability)}
   ${field('Open-source status', 'openSourceStatus', d.openSourceStatus)}
   ${field('Internship status', 'internshipStatus', d.internshipStatus)}
   ${field('Degree', 'education.degree', d.education?.degree)}
   ${field('University', 'education.university', d.education?.university)}
   ${field('Specialization', 'specialization', d.specialization)}
   ${field('Photo / portrait', 'portraitArt', d.portraitArt, { hint: 'art/tuhin.webp or assets/images/…' })}
   ${field('Resume URL', 'resumeUrl', d.resumeUrl, { input: 'url' })}
   ${field('GitHub username', 'githubUsername', d.githubUsername)}
   ${field('Website', 'website', d.website, { input: 'url' })}
   ${field('Email', 'email', d.email, { input: 'email' })}
  </div>
  ${field('Short bio', 'shortBio', d.shortBio, { type: 'textarea' })}
  ${field('Detailed bio', 'detailedBio', d.detailedBio, { type: 'textarea' })}
  ${field('Interests (one per line)', 'interests', d.interests, { type: 'list' })}
  ${field('Currently learning (one per line)', 'currentlyLearning', d.currentlyLearning, { type: 'list' })}
  ${field('Current projects (one per line)', 'currentProjects', d.currentProjects, { type: 'list' })}
  <div class="row">${btn('Save profile', 'save-profile', 'pri')}${btn('Preview About', 'preview-about')}</div></form></div>`;
  bind(panel, 'click', '[data-act]', (e) => {
    const a = e.currentTarget.dataset.act;
    if (a === 'save-profile') { try { save('profile', readForm(panel.querySelector('#profileForm'))); } catch (err) { toast(err.message, true); } }
    if (a === 'preview-about') window.open('/preview/#about', '_blank', 'noopener');
  });
}

/* ---------------- Projects ---------------- */
async function renderProjects(panel) {
  const repos = await load('repos');
  const overrides = await load('projects');
  const map = overrides.overrides || {};
  const rows = repos.repos.filter((r) => !r.private).map((r) => {
    const o = map[String(r.id)] || map[r.name] || {};
    return `<tr><td>${esc(r.name)}<div class="muted">${esc(r.language || '')} · ★${esc(r.stars)}</div></td>
      <td>${o.displayTitle ? esc(o.displayTitle) : '<span class="muted">auto</span>'}</td>
      <td>${o.pinned ? '<span class="badge ok">pinned</span>' : ''}${o.featured ? '<span class="badge">featured</span>' : ''}${o.hidden || o.visible === false ? '<span class="badge err">hidden</span>' : ''}</td>
      <td>${btn('Edit override', `edit-project:${esc(String(r.id))}:${esc(r.name)}`, 'mini')}</td></tr>`;
  }).join('');
  panel.innerHTML = `<div class="card"><h3>GitHub repositories</h3>
   <p class="muted">Automation never overwrites overrides. Private, archived, forks and hidden-topic repos are excluded unless manually included.</p>
   <div class="row">${btn('Refresh from GitHub', 'sync', 'pri')}${btn('Edit work order', 'goto-settings')}</div>
   <div style="overflow:auto;max-height:52vh"><table><thead><tr><th>Repository</th><th>Override title</th><th>Flags</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></div>
   <div id="projectEditor"></div>`;
  bind(panel, 'click', '[data-act]', (e) => {
    const a = e.currentTarget.dataset.act;
    if (a === 'sync') actions.sync();
    else if (a === 'goto-settings') { current = 'settings'; render(); }
    else if (a.startsWith('edit-project:')) {
      const [, id, name] = a.split(':');
      editProject(panel.querySelector('#projectEditor'), id, name, map[id] || map[name] || { repoId: id, repoName: name }, overrides, repos);
    }
  });
}
function editProject(box, id, name, o, overrides, repos) {
  const repo = repos.repos.find((r) => String(r.id) === id || r.name === name) || {};
  const defaults = { repoId: id, repoName: name, displayTitle: repo.name, lead: repo.description || '', description: '', art: 'ink', artwork: '', backgroundColor: '', screenshots: [], intro: '', caseStudy: '', architecture: '', stack: [], status: '', demoUrl: '', docsUrl: '', videoUrl: '', benchmarks: [], featured: false, featuredPosition: null, customOrder: null, hidden: false, pinned: false, visible: true, include: false };
  const d = { ...defaults, ...o };
  box.innerHTML = `<div class="card"><h3>Override: ${esc(name)}</h3><form id="projForm"><div class="grid">
   ${field('Display title', 'displayTitle', d.displayTitle)}
   ${field('Cover template / art', 'art', d.art, { list: 'artList' })}
   ${field('Custom artwork path', 'artwork', d.artwork)}
   ${field('Background colour', 'backgroundColor', d.backgroundColor)}
   ${field('Status', 'status', d.status, { select: true, options: ['', 'completed', 'in-development', 'experimental', 'archived'] })}
   ${field('Featured position', 'featuredPosition', d.featuredPosition, { type: 'number' })}
   ${field('Custom order', 'customOrder', d.customOrder, { type: 'number' })}
   ${field('Demo URL', 'demoUrl', d.demoUrl, { input: 'url' })}
   ${field('Docs URL', 'docsUrl', d.docsUrl, { input: 'url' })}
   ${field('Video URL', 'videoUrl', d.videoUrl, { input: 'url' })}
  </div>
  ${field('Lead', 'lead', d.lead, { type: 'textarea', rows: 2 })}
  ${field('Detailed description', 'description', d.description, { type: 'textarea' })}
  ${field('Intro', 'intro', d.intro, { type: 'textarea', rows: 2 })}
  ${field('Case study', 'caseStudy', d.caseStudy, { type: 'textarea' })}
  ${field('Architecture', 'architecture', d.architecture, { type: 'textarea' })}
  ${field('Stack (one per line)', 'stack', d.stack, { type: 'list' })}
  ${field('Screenshots (one path per line)', 'screenshots', d.screenshots, { type: 'list' })}
  ${field('Benchmarks (one per line)', 'benchmarks', d.benchmarks, { type: 'list' })}
  <div class="row">
   ${field('Pinned', 'pinned', d.pinned, { type: 'bool' })}${field('Featured', 'featured', d.featured, { type: 'bool' })}
   ${field('Include even if archived/fork/hidden topic', 'include', d.include, { type: 'bool' })}
   ${field('Hidden', 'hidden', d.hidden, { type: 'bool' })}${field('Visible', 'visible', d.visible, { type: 'bool' })}
  </div>
  <datalist id="artList">${['chrome', 'cloud', 'paper', 'blue', 'lid', 'night', 'red', 'coral', 'tan', 'blue2', 'lime', 'ink'].map((x) => `<option value="${x}">`).join('')}</datalist>
  <div class="row">${btn('Save override', 'save-proj', 'pri')}${btn('Remove override', 'remove-proj', 'danger')}${btn('Preview card', 'preview-proj')}</div></form>
  <div id="projPreview" class="previewBox" hidden></div></div>`;
  box.querySelector('[data-act="save-proj"]').onclick = () => {
    try {
      overrides.overrides[id] = readForm(box.querySelector('#projForm'));
      save('projects', overrides);
    } catch (err) { toast(err.message, true); }
  };
  box.querySelector('[data-act="remove-proj"]').onclick = () => { delete overrides.overrides[id]; save('projects', overrides); box.replaceChildren(); };
  box.querySelector('[data-act="preview-proj"]').onclick = () => {
    const v = readForm(box.querySelector('#projForm'));
    const p = box.querySelector('#projPreview'); p.hidden = false;
    p.innerHTML = `<div class="tilePreview" style="background:${esc(v.backgroundColor || '#211f1f')}">${esc(v.displayTitle || name)}<div class="muted" style="margin-top:8px;color:#ddd">${esc(v.art)}</div></div>`;
  };
}

/* ---------------- Skills ---------------- */
async function renderSkills(panel) {
  const d = await load('skills');
  const cats = d.categories || [], skills = d.skills || [];
  const catId = selected.skillCat || cats[0]?.id;
  selected.skillCat = catId;
  const own = skills.filter((s) => s.categoryId === catId);
  panel.innerHTML = `<div class="split">
   <div class="card"><h3>Categories</h3><div class="list">${cats.map((c) => `<button data-cat="${esc(c.id)}" aria-current="${c.id === catId}">${esc(c.name)} (${skills.filter((s) => s.categoryId === c.id).length})</button>`).join('')}</div>
    <div class="row" style="margin-top:12px">${btn('Add category', 'add-cat', 'mini')}</div></div>
   <div><div class="card"><h3>Skills in ${esc(cats.find((c) => c.id === catId)?.name || '')}</h3>
    <div class="list">${own.map((s, i) => `<button data-skill="${esc(s.id)}" aria-current="${selected.skillId === s.id}">${esc(s.name)}${s.visible === false ? ' (hidden)' : ''}</button>`).join('')}</div>
    <div class="row" style="margin-top:12px">${btn('Add skill', 'add-skill', 'mini')}${btn('Save order', 'save-skills', 'pri')}</div></div>
    <div id="skillEditor"></div><div id="catEditor"></div></div></div>`;
  bind(panel, 'click', '[data-cat]', (e) => { selected.skillCat = e.currentTarget.dataset.cat; selected.skillId = null; renderSkills(panel); });
  bind(panel, 'click', '[data-skill]', (e) => { selected.skillId = e.currentTarget.dataset.skill; editSkill(panel.querySelector('#skillEditor'), d, selected.skillId); });
  bind(panel, 'click', '[data-act]', (e) => {
    const a = e.currentTarget.dataset.act;
    if (a === 'add-cat') editCategory(panel.querySelector('#catEditor'), d);
    if (a === 'add-skill') { const s = { id: 'skill-' + Date.now().toString(36), name: 'New skill', categoryId: catId, iconId: iconIds[0] || 'sbom', iconColor: '', customSvg: '', shortDescription: '', detailedDescription: '', howIUseIt: '', learningStatus: 'active', proficiency: null, years: null, relatedProjects: [], docsUrl: '', order: skills.length, featured: false, visible: true }; d.skills.push(s); selected.skillId = s.id; editSkill(panel.querySelector('#skillEditor'), d, s.id); }
    if (a === 'save-skills') save('skills', d);
  });
  if (selected.skillId) editSkill(panel.querySelector('#skillEditor'), d, selected.skillId);
}
function editSkill(box, d, id) {
  const idx = d.skills.findIndex((s) => s.id === id); if (idx < 0) return;
  const s = d.skills[idx];
  box.innerHTML = `<div class="card"><h3>Edit skill: ${esc(s.name)}</h3><form id="skillForm"><div class="grid">
   ${field('ID', 'id', s.id)}${field('Name', 'name', s.name)}${field('Category', 'categoryId', s.categoryId, { select: true, options: d.categories.map((c) => c.id) })}
   ${field('Icon ID', 'iconId', s.iconId, { list: 'iconList' })}${field('Icon colour', 'iconColor', s.iconColor)}
   ${field('Learning status', 'learningStatus', s.learningStatus || '', { select: true, options: ['', 'active', 'learning', 'exploring', 'complete'] })}
   ${field('Proficiency (optional)', 'proficiency', s.proficiency)}${field('Years (optional)', 'years', s.years)}
   ${field('Docs URL', 'docsUrl', s.docsUrl, { input: 'url' })}${field('Order', 'order', s.order, { type: 'number' })}
  </div>
  ${field('Short description', 'shortDescription', s.shortDescription, { type: 'textarea', rows: 2 })}
  ${field('Detailed description', 'detailedDescription', s.detailedDescription, { type: 'textarea', rows: 2 })}
  ${field('How I use it', 'howIUseIt', s.howIUseIt, { type: 'textarea', rows: 2 })}
  ${field('Custom SVG (replaces icon)', 'customSvg', s.customSvg, { type: 'textarea', rows: 2 })}
  ${field('Related projects (repo names, one per line)', 'relatedProjects', s.relatedProjects, { type: 'list' })}
  <div class="row">${field('Featured', 'featured', s.featured, { type: 'bool' })}${field('Visible', 'visible', s.visible, { type: 'bool' })}</div>
  <datalist id="iconList">${iconIds.map((x) => `<option value="${x}">`).join('')}</datalist>
  <div class="row">${btn('Save skill', 'save-skill', 'pri')}${btn('Move up', 'up-skill')}${btn('Move down', 'down-skill')}${btn('Delete skill', 'del-skill', 'danger')}${btn('Card preview', 'preview-skill')}</div></form>
  <div id="skillPreview" class="previewBox" hidden></div></div>`;
  box.querySelector('[data-act="save-skill"]').onclick = () => { try { d.skills[idx] = readForm(box.querySelector('#skillForm')); save('skills', d); } catch (e) { toast(e.message, true); } };
  box.querySelector('[data-act="up-skill"]').onclick = () => { if (idx > 0) [d.skills[idx - 1], d.skills[idx]] = [d.skills[idx], d.skills[idx - 1]]; save('skills', d); };
  box.querySelector('[data-act="down-skill"]').onclick = () => { if (idx < d.skills.length - 1) [d.skills[idx + 1], d.skills[idx]] = [d.skills[idx], d.skills[idx + 1]]; save('skills', d); };
  box.querySelector('[data-act="del-skill"]').onclick = () => { d.skills.splice(idx, 1); selected.skillId = null; save('skills', d); };
  box.querySelector('[data-act="preview-skill"]').onclick = () => {
    const v = readForm(box.querySelector('#skillForm'));
    const p = box.querySelector('#skillPreview'); p.hidden = false;
    p.innerHTML = `<div class="tilePreview" style="background:${esc(d.categories.find((c) => c.id === v.categoryId)?.background || '#131416')}">${esc(v.name)}<div class="muted" style="margin-top:8px;color:#ddd">#tech-${esc(v.iconId)}</div></div>`;
  };
}
function editCategory(box, d) {
  const c = { id: 'category-' + Date.now().toString(36), name: 'New category', background: '#131416', foreground: '#fff', order: d.categories.length, visible: true };
  d.categories.push(c);
  box.innerHTML = `<div class="card"><h3>New category</h3><form id="catForm"><div class="grid">
   ${field('ID', 'id', c.id)}${field('Name', 'name', c.name)}${field('Background', 'background', c.background)}${field('Foreground', 'foreground', c.foreground)}${field('Order', 'order', c.order, { type: 'number' })}
  </div><div class="row">${field('Visible', 'visible', true, { type: 'bool' })}</div>
  <div class="row">${btn('Save category', 'save-cat', 'pri')}${btn('Cancel', 'cancel-cat')}</div></form></div>`;
  box.querySelector('[data-act="save-cat"]').onclick = () => { try { Object.assign(c, readForm(box.querySelector('#catForm'))); save('skills', d); box.replaceChildren(); } catch (e) { toast(e.message, true); } };
  box.querySelector('[data-act="cancel-cat"]').onclick = () => { d.categories.pop(); box.replaceChildren(); };
}

/* ---------------- Certifications ---------------- */
async function renderCertifications(panel) {
  const d = await load('certifications');
  const selectedCert = selected.certId || d.certifications[0]?.id;
  panel.innerHTML = `<div class="split">
   <div class="card"><h3>Certifications (${d.certifications.length})</h3><div class="list">${d.certifications.map((c) => `<button data-cert="${esc(c.id)}" aria-current="${c.id === selectedCert}">${esc(c.title)} · ${esc(c.status)}</button>`).join('') || '<div class="muted" style="padding:10px">Empty — renders Upcoming card</div>'}</div>
    <div class="row" style="margin-top:12px">${btn('Add certification', 'add-cert', 'mini')}${btn('Save all', 'save-certs', 'pri')}</div></div>
   <div id="certEditor"></div></div>`;
  bind(panel, 'click', '[data-cert]', (e) => { selected.certId = e.currentTarget.dataset.cert; renderCertifications(panel); });
  bind(panel, 'click', '[data-act]', (e) => {
    const a = e.currentTarget.dataset.act;
    if (a === 'add-cert') {
      const c = { id: 'cert-' + Date.now().toString(36), title: 'New certification', issuer: '', category: '', status: 'upcoming', description: '', relatedSkills: [], issueDate: '', expiryDate: '', examDate: '', credentialId: '', credentialUrl: '', image: '', pdf: '', progress: null, featured: false, order: d.certifications.length, visible: true, allowDownload: false, privateDocument: false };
      d.certifications.push(c); selected.certId = c.id; renderCertifications(panel);
    }
    if (a === 'save-certs') save('certifications', d);
  });
  const c = d.certifications.find((x) => x.id === selectedCert);
  if (c) editCert(panel.querySelector('#certEditor'), d, c);
}
function editCert(box, d, c) {
  box.innerHTML = `<div class="card"><h3>Edit: ${esc(c.title)}</h3><form id="certForm"><div class="grid">
   ${field('ID', 'id', c.id)}${field('Title', 'title', c.title)}${field('Issuer', 'issuer', c.issuer)}${field('Category', 'category', c.category)}
   ${field('Status', 'status', c.status, { select: true, options: ['upcoming', 'in-progress', 'completed'] })}
   ${field('Issue date', 'issueDate', c.issueDate)}${field('Expiry date', 'expiryDate', c.expiryDate)}${field('Exam date', 'examDate', c.examDate)}
   ${field('Progress %', 'progress', c.progress, { type: 'number' })}${field('Credential ID', 'credentialId', c.credentialId)}
   ${field('Credential URL', 'credentialUrl', c.credentialUrl, { input: 'url' })}${field('Image', 'image', c.image)}${field('PDF', 'pdf', c.pdf)}
   ${field('Order', 'order', c.order, { type: 'number' })}
  </div>
  ${field('Description', 'description', c.description, { type: 'textarea' })}
  ${field('Related skill IDs (one per line)', 'relatedSkills', c.relatedSkills, { type: 'list' })}
  <div class="row">${field('Featured', 'featured', c.featured, { type: 'bool' })}${field('Visible', 'visible', c.visible, { type: 'bool' })}${field('Allow download', 'allowDownload', c.allowDownload, { type: 'bool' })}${field('Private document', 'privateDocument', c.privateDocument, { type: 'bool' })}</div>
  <div class="row"><label>Upload image/PDF</label><input type="file" id="certUpload" accept=".png,.jpg,.jpeg,.webp,.svg,.pdf"></div>
  <div class="row">${btn('Save certification', 'save-cert', 'pri')}${btn('Delete', 'del-cert', 'danger')}${btn('Card preview', 'preview-cert')}${btn('Public preview', 'public-cert')}</div></form>
  <div id="certPreview" class="previewBox" hidden></div>
  <div class="muted" style="margin-top:10px">Public preview shows the live portfolio sheet. Confirm private documents before publishing them.</div></div>`;
  box.querySelector('[data-act="save-cert"]').onclick = () => { try { Object.assign(c, readForm(box.querySelector('#certForm'))); save('certifications', d); } catch (e) { toast(e.message, true); } };
  box.querySelector('[data-act="del-cert"]').onclick = () => { d.certifications = d.certifications.filter((x) => x.id !== c.id); selected.certId = null; save('certifications', d); };
  box.querySelector('#certUpload').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const kind = /\.pdf$/i.test(f.name) ? 'certificates' : 'images';
    try {
      const r = await api(`/api/assets/upload?kind=${kind}&name=${encodeURIComponent(f.name)}`, { method: 'POST', body: f, raw: true, headers: { 'Content-Type': 'application/octet-stream' } });
      const key = kind === 'certificates' ? 'pdf' : 'image';
      box.querySelector(`[data-key="${key}"]`).value = r.path;
      toast(`Uploaded ${r.path}`);
    } catch (err) { toast(err.message, true); }
  };
  box.querySelector('[data-act="preview-cert"]').onclick = () => {
    const v = readForm(box.querySelector('#certForm'));
    const p = box.querySelector('#certPreview'); p.hidden = false;
    p.innerHTML = `<div class="tilePreview" style="background:#fffaf0;color:#1d2bbc">${esc(v.title)}<div class="muted" style="margin-top:8px">${esc(v.status)} · ${esc(v.issuer)}</div></div>`;
  };
  box.querySelector('[data-act="public-cert"]').onclick = () => {
    if (c.privateDocument && !confirm('This certification has a private document. Confirm you intend to preview it publicly?')) return;
    window.open('/preview/#certifications', '_blank', 'noopener');
  };
}

/* ---------------- Writing ---------------- */
async function renderWriting(panel) {
  const manual = await load('writing'), medium = await load('medium');
  const sel = selected.articleId || manual.articles[0]?.id;
  panel.innerHTML = `<div class="card"><h3>Articles</h3><div class="row">
   ${btn('Sync Medium RSS', 'sync-medium', 'pri')}${btn('Add local article', 'add-article')}${btn('Save all manual', 'save-writing')}
   <span class="badge">${medium.articles?.length || 0} Medium</span><span class="badge">${manual.articles.length} manual</span></div>
   <div class="split" style="margin-top:12px"><div class="list">${manual.articles.map((a) => `<button data-article="${esc(a.id)}" aria-current="${a.id === sel}">${esc(a.title)}${a.hidden ? ' (hidden)' : ''}${a.pinned ? ' 📌' : ''}</button>`).join('')}</div><div id="articleEditor"></div></div></div>
   <div class="card"><h3>Generated Medium entries</h3><div class="list">${(medium.articles || []).map((a) => `<button disabled>${esc(a.date?.slice(0, 10) || '')} · ${esc(a.title)}</button>`).join('') || '<div class="muted" style="padding:10px">No feed entries yet.</div>'}</div></div>`;
  bind(panel, 'click', '[data-article]', (e) => { selected.articleId = e.currentTarget.dataset.article; renderWriting(panel); });
  bind(panel, 'click', '[data-act]', (e) => {
    const a = e.currentTarget.dataset.act;
    if (a === 'sync-medium') actions.sync().then(() => { cache.medium = null; cache.writing = null; renderWriting(panel); });
    if (a === 'add-article') {
      const art = { id: 'article-' + Date.now().toString(36), title: 'New article', type: 'writing', art: 'paper', lead: '', body: '', canonicalUrl: '', source: 'manual', pinned: false, hidden: false, date: '', categories: [], tags: [], author: 'Tuhin Kanti Ghosh', readingTime: null, cover: '' };
      manual.articles.push(art); selected.articleId = art.id; renderWriting(panel);
    }
    if (a === 'save-writing') save('writing', manual);
  });
  const a = manual.articles.find((x) => x.id === sel);
  if (a) editArticle(panel.querySelector('#articleEditor'), manual, a);
}
function editArticle(box, manual, a) {
  box.innerHTML = `<form id="artForm"><div class="grid">
   ${field('ID', 'id', a.id)}${field('Title', 'title', a.title)}${field('Art', 'art', a.art, { select: true, options: ['paper', 'coral', 'ink', 'lime', 'tan', 'blue2'] })}
   ${field('Date', 'date', a.date)}${field('Canonical URL', 'canonicalUrl', a.canonicalUrl, { input: 'url' })}${field('Cover', 'cover', a.cover)}${field('Author', 'author', a.author)}
   ${field('Reading time', 'readingTime', a.readingTime, { type: 'number' })}
  </div>
  ${field('Lead', 'lead', a.lead, { type: 'textarea', rows: 2 })}${field('Body', 'body', a.body, { type: 'textarea', rows: 4 })}
  ${field('Categories (one per line)', 'categories', a.categories, { type: 'list' })}${field('Tags (one per line)', 'tags', a.tags, { type: 'list' })}
  <div class="row">${field('Pinned', 'pinned', a.pinned, { type: 'bool' })}${field('Hidden', 'hidden', a.hidden, { type: 'bool' })}${field('Draft (hidden)', 'draft', false, { type: 'bool' })}</div>
  <div class="row"><label>Cover upload</label><input type="file" id="artUpload" accept=".png,.jpg,.jpeg,.webp,.svg"></div>
  <div class="row">${btn('Save article', 'save-art', 'pri')}${btn('Delete', 'del-art', 'danger')}${btn('Preview', 'preview-art')}</div></form>
  <div id="artPreview" class="previewBox" hidden></div>`;
  box.querySelector('[data-act="save-art"]').onclick = () => {
    try { const v = readForm(box.querySelector('#artForm')); delete v.draft; if (v.draft) v.hidden = true; Object.assign(a, v); save('writing', manual); }
    catch (e) { toast(e.message, true); }
  };
  box.querySelector('[data-key="draft"]').onchange = (e) => { if (e.target.checked) box.querySelector('[data-key="hidden"]').checked = true; };
  box.querySelector('[data-act="del-art"]').onclick = () => { manual.articles = manual.articles.filter((x) => x.id !== a.id); selected.articleId = null; save('writing', manual); };
  box.querySelector('#artUpload').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { const r = await api(`/api/assets/upload?kind=images&name=${encodeURIComponent(f.name)}`, { method: 'POST', body: f, raw: true, headers: { 'Content-Type': 'application/octet-stream' } }); box.querySelector('[data-key="cover"]').value = r.path; toast(`Uploaded ${r.path}`); }
    catch (err) { toast(err.message, true); }
  };
  box.querySelector('[data-act="preview-art"]').onclick = () => {
    const v = readForm(box.querySelector('#artForm')); const p = box.querySelector('#artPreview'); p.hidden = false;
    p.innerHTML = `<div class="tilePreview" style="background:#faf9f6;color:#191917">${esc(v.title)}<div class="muted" style="margin-top:8px">${esc(v.lead)}</div></div>`;
  };
}

/* ---------------- Stats ---------------- */
async function renderStats(panel) {
  const s = await load('stats');
  panel.innerHTML = `<div class="card"><h3>GitHub statistics snapshot</h3>
   <p class="muted">Generated ${esc(s.generatedAt || '—')} · timezone ${esc(s.range?.timezone || 'Asia/Kolkata')}</p>
   <div class="grid">${Object.entries(s.stats || {}).map(([k, v]) => `<div class="card"><h3>${esc(k)}</h3><div style="font:24px/1 monospace">${esc(v ?? '—')}</div></div>`).join('')}</div>
   ${s.coverage?.note ? `<p class="muted">${esc(s.coverage.note)}</p>` : ''}
   ${s.streakNote ? `<p class="muted">${esc(s.streakNote)}</p>` : ''}
   <div class="row">${btn('Sync now', 'sync', 'pri')}${btn('View in portfolio', 'preview-stats')}</div></div>`;
  bind(panel, 'click', '[data-act]', (e) => {
    if (e.currentTarget.dataset.act === 'sync') actions.sync().then(() => { cache.stats = null; renderStats(panel); });
    if (e.currentTarget.dataset.act === 'preview-stats') window.open('/preview/#stats', '_blank', 'noopener');
  });
}

/* ---------------- Contact ---------------- */
async function renderContact(panel) {
  const d = await load('contact');
  panel.innerHTML = `<div class="card"><h3>Contact platforms</h3>
   ${d.platforms.map((p, i) => `<div class="field"><div class="grid">
    ${field('Name', `platforms.${i}.name`, p.name)}
    ${field('URL', `platforms.${i}.url`, p.url, { input: 'url' })}
    ${field('Email', `platforms.${i}.email`, p.email)}
    ${field('Icon', `platforms.${i}.icon`, p.icon, { list: 'linkList' })}
    ${field('Order', `platforms.${i}.order`, p.order, { type: 'number' })}
    ${field('Enabled', `platforms.${i}.enabled`, p.enabled, { type: 'bool' })}
    ${field('External', `platforms.${i}.external`, p.external, { type: 'bool' })}
    ${field('Copyable', `platforms.${i}.copyable`, p.copyable, { type: 'bool' })}
   </div><div class="row">${btn('Move up', 'up:' + i, 'mini')}${btn('Move down', 'down:' + i, 'mini')}${btn('Remove', 'del:' + i, 'mini danger')}</div></div>`).join('')}
   <datalist id="linkList">${[...linkIds, ...linkIds.map((x) => x.replace(/^link-/, ''))].map((x) => `<option value="${x}">`).join('')}</datalist>
   <div class="row">${btn('Add platform', 'add-platform')}${btn('Save contact', 'save-contact', 'pri')}${btn('Preview contact', 'preview-contact')}</div></div>`;
  bind(panel, 'click', '[data-act]', (e) => {
    const a = e.currentTarget.dataset.act;
    try { if (a !== 'add-platform') Object.assign(d, readForm(panel)); } catch (err) { toast(err.message, true); return; }
    if (a === 'save-contact') save('contact', d);
    if (a === 'preview-contact') window.open('/preview/#contact', '_blank', 'noopener');
    if (a === 'add-platform') d.platforms.push({ id: 'platform-' + Date.now().toString(36), name: 'New platform', icon: 'link-github', url: '', enabled: true, order: d.platforms.length, external: true });
    if (a.startsWith('up:')) { const i = Number(a.slice(3)); if (i > 0) [d.platforms[i - 1], d.platforms[i]] = [d.platforms[i], d.platforms[i - 1]]; }
    if (a.startsWith('down:')) { const i = Number(a.slice(5)); if (i < d.platforms.length - 1) [d.platforms[i + 1], d.platforms[i]] = [d.platforms[i], d.platforms[i + 1]]; }
    if (a.startsWith('del:')) d.platforms.splice(Number(a.slice(4)), 1);
    if (a !== 'save-contact' && a !== 'preview-contact') renderContact(panel);
  });
}

/* ---------------- Assets ---------------- */
async function renderAssets(panel) {
  const { assets } = await api('/api/assets');
  panel.innerHTML = `<div class="card"><h3>Upload asset</h3><div class="row">
   <select id="assetKind"><option value="images">images</option><option value="icons">icons</option><option value="project-covers">project-covers</option><option value="certificates">certificates</option></select>
   <input type="file" id="assetFile" accept=".png,.jpg,.jpeg,.webp,.gif,.svg,.pdf,.mp4,.woff2">
   ${btn('Upload', 'upload-asset', 'pri')}</div>
   <p class="muted">Allowed: png, jpg, webp, gif, svg, pdf, mp4, woff2 · max 10 MB. Unused assets are never auto-deleted.</p></div>
   <div class="card"><h3>Assets (${assets.length})</h3><table><thead><tr><th>Path</th><th>Size</th><th>Status</th><th></th></tr></thead><tbody>
   ${assets.map((a) => `<tr><td>${esc(a.path)}</td><td>${(a.bytes / 1024).toFixed(1)} KB</td><td><span class="badge ${a.used ? 'ok' : 'warn'}">${a.used ? 'referenced' : 'unused'}</span></td><td>${btn('Remove', 'remove:' + esc(a.path), 'mini danger')}</td></tr>`).join('')}
   </tbody></table></div>`;
  panel.querySelector('[data-act="upload-asset"]').onclick = async () => {
    const f = panel.querySelector('#assetFile').files[0]; if (!f) { toast('Choose a file first', true); return; }
    const kind = panel.querySelector('#assetKind').value;
    try { const r = await api(`/api/assets/upload?kind=${kind}&name=${encodeURIComponent(f.name)}`, { method: 'POST', body: f, raw: true, headers: { 'Content-Type': 'application/octet-stream' } }); toast(`Uploaded ${r.path}`); renderAssets(panel); }
    catch (e) { toast(e.message, true); }
  };
  bind(panel, 'click', '[data-act^="remove:"]', async (e) => {
    const p = e.currentTarget.dataset.act.slice(7);
    if (!confirm(`Remove unused asset ${p}?`)) return;
    try { await api('/api/assets/remove', { method: 'POST', body: { path: p, confirm: true } }); toast(`Removed ${p}`); renderAssets(panel); }
    catch (err) { toast(err.message, true); }
  });
}

/* ---------------- Settings ---------------- */
async function renderSettings(panel) {
  const d = await load('settings');
  const flat = {
    siteTitle: d.siteTitle, seoDescription: d.seoDescription, dateFormat: d.dateFormat,
    'theme.background': d.theme?.background, 'theme.foreground': d.theme?.foreground, 'theme.accent': d.theme?.accent,
    'animation.speed': d.animation?.speed, 'animation.intensity': d.animation?.intensity, 'animation.reducedMotion': d.animation?.reducedMotion,
    'stats.timezone': d.stats?.timezone, 'stats.refreshHours': d.stats?.refreshHours, 'stats.showContributionGraph': d.stats?.showContributionGraph, 'stats.showStreaks': d.stats?.showStreaks, 'stats.maxMonthlyMonths': d.stats?.maxMonthlyMonths,
    'projects.maxVisibleRepos': d.projects?.maxVisibleRepos, 'projects.includeForks': d.projects?.includeForks, 'projects.includeArchived': d.projects?.includeArchived, 'projects.autoGenerateCovers': d.projects?.autoGenerateCovers,
    'medium.feedUrl': d.medium?.feedUrl, 'medium.username': d.medium?.username, 'medium.preserveHistorical': d.medium?.preserveHistorical,
    'social.ogImage': d.social?.ogImage, 'social.twitterCard': d.social?.twitterCard, 'social.canonicalUrl': d.social?.canonicalUrl,
    'contact.showEmpty': d.contact?.showEmpty,
    projectSort: d.projectSort, certificationSort: d.certificationSort, featuredProjectCount: d.featuredProjectCount
  };
  const bools = new Set(['stats.showContributionGraph', 'stats.showStreaks', 'projects.includeForks', 'projects.includeArchived', 'projects.autoGenerateCovers', 'medium.preserveHistorical', 'social.showEmpty', 'contact.showEmpty']);
  const nums = new Set(['stats.refreshHours', 'stats.maxMonthlyMonths', 'projects.maxVisibleRepos', 'featuredProjectCount']);
  panel.innerHTML = `<div class="card"><h3>Website settings</h3><form id="settingsForm"><div class="grid">
   ${Object.entries(flat).map(([k, v]) => field(k, k, v, { type: bools.has(k) ? 'bool' : nums.has(k) ? 'number' : 'string' })).join('')}
  </div>
  ${field('Card work order (section:id, one per line)', 'workOrder', d.workOrder, { type: 'list' })}
  ${field('Skill category order (one per line)', 'skillCategoryOrder', d.skillCategoryOrder, { type: 'list' })}
  ${field('Contact order (one per line)', 'contact.order', d.contact?.order, { type: 'list' })}
  ${field('Hidden project topics (one per line)', 'projects.hiddenTopics', d.projects?.hiddenTopics, { type: 'list' })}
  ${field('Order project topics (one per line)', 'projects.orderTopics', d.projects?.orderTopics, { type: 'list' })}
  <h3>Visible sections</h3><div class="row">${Object.entries(d.visibleSections || {}).map(([k, v]) => field(k, `visibleSections.${k}`, v, { type: 'bool' })).join('')}</div>
  <div class="row">${btn('Save settings', 'save-settings', 'pri')}</div></form></div>`;
  panel.querySelector('[data-act="save-settings"]').onclick = () => { try { save('settings', readForm(panel.querySelector('#settingsForm'))); } catch (e) { toast(e.message, true); } };
}

/* ---------------- Preview ---------------- */
async function renderPreview(panel) {
  const sizes = [
    ['Desktop 1440×900', 1440, 900], ['Laptop 1366×768', 1366, 768],
    ['Tablet 768×1024', 768, 1024], ['Mobile portrait 390×844', 390, 844],
    ['Mobile landscape 844×390', 844, 390]
  ];
  panel.innerHTML = `<div class="card"><h3>Live portfolio preview</h3><div class="row">
   ${sizes.map(([label, w, h], i) => btn(label, `size:${i}:${w}:${h}`, i === 0 ? 'pri' : 'act')).join('')}
   ${btn('Reload preview', 'reload-preview')}</div>
   <div class="row">${btn('About', 'hash:about')}${btn('Projects', 'hash:projects')}${btn('Skills', 'hash:skills')}${btn('Certifications', 'hash:certifications')}${btn('Contact', 'hash:contact')}${btn('Stats', 'hash:stats')}</div>
   <iframe id="previewFrame" title="Portfolio preview" src="/preview/"></iframe></div>`;
  const frame = panel.querySelector('#previewFrame');
  bind(panel, 'click', '[data-act]', (e) => {
    const a = e.currentTarget.dataset.act;
    if (a.startsWith('size:')) { const [, , w, h] = a.split(':'); frame.style.width = Math.min(Number(w), 1440) + 'px'; frame.style.height = Number(h) + 'px'; }
    else if (a.startsWith('hash:')) frame.src = '/preview/#' + a.slice(5);
    else frame.src = '/preview/?t=' + Date.now();
  });
}

/* ---------------- History & Publish ---------------- */
async function renderHistory(panel) {
  const [h, o] = await Promise.all([api('/api/history'), api('/api/overview')]);
  panel.innerHTML = `<div class="card"><h3>Publish</h3><p class="muted">${o.changes} pending changes · branch ${esc(o.branch)}</p>
   <div class="field"><label>Commit message</label><input type="text" id="publishMsg" placeholder="chore: update portfolio content"></div>
   <div class="row">${btn('Publish changes', 'do-publish', 'pri')}${btn('Open live site', 'live')}</div>
   <div id="publishOut"></div></div>
   <div class="card"><h3>Deployment status</h3><div id="deployOut">Loading…</div></div>
   <div class="card"><h3>Version history</h3><div style="max-height:60vh;overflow:auto">${h.commits.map((c) => `<div style="border-bottom:1px solid #eceef1;padding:10px 0">
    <div class="row"><span class="badge">${esc(c.short)}</span><strong>${esc(c.subject)}</strong><span class="muted">${esc(c.date)}</span><a href="${esc(c.url)}" target="_blank" rel="noopener">GitHub ↗</a></div>
    <div class="muted">${esc(c.files.slice(0, 8).join(', '))}${c.files.length > 8 ? ` … +${c.files.length - 8}` : ''}</div>
    <div class="row" style="margin-top:6px">${btn('Rollback this commit', 'rollback:' + esc(c.full), 'mini danger')}</div>
    <div data-rollback="${esc(c.full)}" hidden><div class="inline"><label><input type="checkbox" class="confirmRoll"> I understand this creates a new revert commit and does not rewrite history</label>
    <label><input type="checkbox" class="pushRoll" checked> Push revert to remote</label>${btn('Confirm revert', 'confirm-rollback:' + esc(c.full), 'mini danger')}</div></div>
   </div>`).join('')}</div><div id="rollbackOut"></div></div>`;
  const deployOut = panel.querySelector('#deployOut');
  api('/api/deploy-status').then((r) => {
    deployOut.innerHTML = r.runs && r.runs.length
      ? r.runs.map((x) => `<div class="row"><span class="badge ${x.conclusion === 'success' ? 'ok' : x.status === 'in_progress' ? 'warn' : ''}">${esc(x.status)} / ${esc(x.conclusion || '—')}</span><a href="${esc(x.htmlUrl)}" target="_blank" rel="noopener">${esc(x.name)} ↗</a><span class="muted">${esc(x.createdAt)} · ${esc(x.headSha?.slice(0, 7))}</span></div>`).join('')
      : '<p class="muted">Public Actions API unavailable without a local token; live site check below.</p>';
  });
  panel.querySelector('[data-act="live"]').onclick = () => window.open('https://tuhin-kanti-ghosh.github.io/', '_blank', 'noopener');
  panel.querySelector('[data-act="do-publish"]').onclick = async () => {
    if (!confirm('Validate, commit and push the approved public files?')) return;
    const out = panel.querySelector('#publishOut');
    try {
      const r = await api('/api/publish', { method: 'POST', body: { confirm: true, message: panel.querySelector('#publishMsg').value } });
      out.innerHTML = `<p class="badge ok">Published ${esc(r.hash || '')} · ${esc(r.files?.length || 0)} files</p><pre>${esc(r.message || '')}</pre>`;
      toast('Published ' + r.hash);
    } catch (e) { out.innerHTML = `<p class="errList">${esc(e.message)}</p>`; toast(e.message, true); }
  };
  bind(panel, 'click', '[data-act^="rollback:"]', (e) => {
    const box = panel.querySelector(`[data-rollback="${e.currentTarget.dataset.act.slice(9)}"]`);
    if (box) box.hidden = !box.hidden;
  });
  bind(panel, 'click', '[data-act^="confirm-rollback:"]', async (e) => {
    const hash = e.currentTarget.dataset.act.slice(17);
    const box = panel.querySelector(`[data-rollback="${hash}"]`);
    if (!box.querySelector('.confirmRoll').checked) { toast('Confirm the revert checkbox first', true); return; }
    try {
      const r = await api('/api/rollback', { method: 'POST', body: { hash, confirm: true, push: box.querySelector('.pushRoll').checked } });
      panel.querySelector('#rollbackOut').innerHTML = `<pre>${esc(r.log)}</pre>`;
      toast('Revert created');
    } catch (err) { toast(err.message, true); }
  });
}

/* ---------------- Global actions & boot ---------------- */
const actions = {
  async sync() {
    status('Syncing…');
    try { const r = await api('/api/sync', { method: 'POST', body: {} }); cache = {};
      toast(r.ok ? 'Sync finished' : 'Sync had failures', !r.ok);
      status(r.ok ? 'Sync done' : 'Sync failed');
      return r;
    } catch (e) { toast(e.message, true); return { ok: false }; }
  },
  async validate() {
    try { const r = await api('/api/validate', { method: 'POST', body: {} });
      toast(r.ok ? 'Validation passed' : `${r.errors.length} validation errors`, !r.ok); return r;
    } catch (e) { toast(e.message, true); }
  },
  gotoPublish() { current = 'history'; render(); },
  gotoPreview() { current = 'preview'; render(); },
  gotoSettings() { current = 'settings'; render(); }
};

const RENDERERS = {
  overview: renderOverview, profile: renderProfile, projects: renderProjects,
  skills: renderSkills, certifications: renderCertifications, writing: renderWriting,
  stats: renderStats, contact: renderContact, assets: renderAssets,
  settings: renderSettings, preview: renderPreview, history: renderHistory
};
async function render() {
  $('#sectionTitle').textContent = SECTIONS.find(([id]) => id === current)?.[1] || current;
  $('#adminNav').querySelectorAll('button').forEach((b) => b.setAttribute('aria-current', String(b.dataset.section === current)));
  const panel = $('#panel'); panel.innerHTML = '<p class="muted">Loading…</p>';
  try { await RENDERERS[current](panel); }
  catch (e) { panel.innerHTML = `<div class="card errList">${esc(e.message)}</div>`; }
}
async function boot() {
  const s = await api('/api/session'); csrf = s.csrf;
  $('#adminNav').innerHTML = SECTIONS.map(([id, label]) => `<button type="button" data-section="${id}">${esc(label)}</button>`).join('');
  $('#adminNav').addEventListener('click', (e) => {
    const b = e.target.closest('[data-section]'); if (!b) return;
    current = b.dataset.section; render();
  });
  await initIcons().catch(() => {});
  await render();
}
boot().catch((e) => { $('#panel').innerHTML = `<div class="card errList">${esc(e.message)}</div>`; });
