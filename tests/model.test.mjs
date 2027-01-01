import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  mergeProjects, groupSkills, buildCertifications, mergeWriting,
  buildContact, buildWork, statsModel, renderCoverHtml, coverFor, DEFAULT_WORK_ORDER
} from '../js/lib/model.js';
import { certDetails } from '../js/certifications.js';
import { counterValue, safeJsonParse } from '../js/lib/util.js';

const J = (p) => JSON.parse(fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
const settings = J('data/settings.json');
const profile = J('data/profile.json');
const skillsData = J('data/skills.json');
const reposData = J('repos.json');
const overrides = J('data/projects.json');
const writingData = J('data/writing.json');
const mediumData = J('data/generated/medium.json');
const infoData = J('data/info.json');
const contactData = J('data/contact.json');

test('baseline: 39 skills, 6 categories and exact curated work order', () => {
  assert.equal(skillsData.skills.length, 39);
  assert.equal(skillsData.categories.length, 6);
  const work = buildWork({ profile, projects: mergeProjects(reposData, overrides, settings, profile), writing: mergeWriting(writingData, mediumData, settings), info: infoData.items, settings });
  assert.deepEqual(work.slice(0, DEFAULT_WORK_ORDER.length).map((w) => w.id), [
    'about', 'cluster-observer', 'evidence', 'keryx', 'rustsec-suite', 'activity',
    'LidKeep', 'sleep', 'rust-read', 'toolkit', 'grc', 'archive'
  ]);
  assert.equal(new Set(work.map((w) => w.id)).size, work.length);
});

test('scenario 1: add a skill and render its reading-view fields', () => {
  const copy = structuredClone(skillsData);
  copy.skills.push({ id: 'wazuh', name: 'Wazuh', categoryId: 'cloud-security', iconId: 'sbom', iconColor: '#79efb0', shortDescription: 'Host IDS and SIEM.', detailedDescription: 'Host intrusion detection and log correlation.', howIUseIt: 'Endpoint telemetry.', learningStatus: 'learning', proficiency: null, years: null, relatedProjects: ['cluster-observer'], docsUrl: 'https://documentation.wazuh.com/', order: 99, featured: false, visible: true });
  const sheets = groupSkills(copy, settings);
  const found = sheets[0].skills.find((s) => s.name === 'Wazuh');
  assert.ok(found);
  assert.equal(found.detailedDescription, 'Host intrusion detection and log correlation.');
  assert.equal(found.learningStatus, 'learning');
});

test('scenario 2: add a category; hide empty categories and empty skills', () => {
  const copy = structuredClone(skillsData);
  copy.categories.push({ id: 'observability', name: 'Observability', background: '#dbeafe', foreground: '#0c1a33', order: 6, visible: true });
  copy.categories.push({ id: 'empty-cat', name: 'Empty', background: '#fff', foreground: '#000', order: 7, visible: true });
  copy.skills.push({ id: 'prometheus', name: 'Prometheus', categoryId: 'observability', iconId: 'sbom', order: 99, visible: true });
  copy.skills.push({ id: 'hidden-one', name: 'Hidden', categoryId: 'observability', iconId: 'sbom', order: 100, visible: false });
  const sheets = groupSkills(copy, settings);
  assert.equal(sheets.at(-1).name, 'Observability');
  assert.equal(sheets.at(-1).skills.length, 1);
  assert.ok(!sheets.some((s) => s.name === 'Empty'));
});

test('scenario 3: overflow categories auto-split into numbered sheets', () => {
  const copy = structuredClone(skillsData);
  for (let i = 0; i < 5; i++) copy.skills.push({ id: 'extra-' + i, name: 'Extra ' + i, categoryId: 'languages', iconId: 'gnubash', order: 50 + i, visible: true });
  const sheets = groupSkills(copy, settings);
  const lang = sheets.filter((s) => s.categoryId === 'languages');
  assert.equal(lang.length, 2);
  assert.equal(lang[0].name, 'Languages — 01/02');
  assert.equal(lang[1].name, 'Languages — 02/02');
  assert.equal(lang[0].skills.length, 9);
  assert.equal(lang[1].skills.length, 1);
});

test('scenario 4: empty certifications render one Upcoming card without fabricated data', () => {
  const sheets = buildCertifications({ certifications: [] }, settings);
  assert.equal(sheets.length, 1);
  assert.equal(sheets[0].name, '');
  assert.equal(sheets[0].status, 'upcoming');
  const html = certDetails(sheets[0].cert || {});
  assert.ok(!/credential|verify/i.test(html));
});

test('scenario 5: completed certification opens viewer with image, PDF and verification', () => {
  const cert = {
    id: 'cka', title: 'Certified Kubernetes Administrator', status: 'completed',
    issuer: 'CNCF', issueDate: '2026-10-01', credentialId: 'CKA-1234',
    credentialUrl: 'https://www.credential.net/verify', image: 'assets/certificates/cka.png',
    pdf: 'assets/certificates/cka.pdf', allowDownload: true, relatedSkills: ['kubernetes'], privateDocument: false
  };
  const sheets = buildCertifications({ certifications: [cert] }, settings);
  assert.equal(sheets.length, 1);
  const html = certDetails(cert, { skills: skillsData.skills });
  assert.match(html, /certViewer/);
  assert.match(html, /certPdf/);
  assert.match(html, /Verify credential/);
  assert.match(html, /Download certificate/);
  assert.match(html, /Kubernetes/);
});

test('scenario 6: new GitHub repo gets deterministic cover and metadata', () => {
  const repos = { repos: [...reposData.repos, { id: '999888777', name: 'new-lab-tool', description: 'A lab utility', language: 'Rust', stars: 4, forks: 1, topics: [], pushedAt: '2026-12-31T00:00:00Z' }] };
  const [p] = mergeProjects(repos, overrides, settings, profile).filter((x) => x.repo === 'new-lab-tool');
  assert.ok(p);
  assert.equal(p.title, 'new-lab-tool');
  assert.equal(p.lead, 'A lab utility');
  assert.equal(p.lang, 'Rust');
  assert.equal(p.metrics, '4 stars · 1 forks');
  const a = coverFor({ repoId: p.repoId, title: p.title }).art;
  const b = coverFor({ repoId: p.repoId, title: p.title }).art;
  assert.equal(a, b);
  assert.match(renderCoverHtml(p, coverFor({ repoId: p.repoId, title: p.title })), /class="cover/);
});

test('scenario 7: customised repo keeps overrides through re-sync', () => {
  const repos = { repos: [...reposData.repos, { id: '555444333', name: 'case-study-repo', description: 'Original description', language: 'Go', stars: 1, forks: 0, topics: ['featured'], pushedAt: '2026-12-30T00:00:00Z' }] };
  const custom = { ...overrides, overrides: { ...overrides.overrides, '555444333': { repoId: '555444333', repoName: 'case-study-repo', displayTitle: 'My Custom Title', lead: 'Custom lead', art: 'paper', caseStudy: 'Detailed case study', pinned: true, visible: true } } };
  const first = mergeProjects(repos, custom, settings, profile).find((x) => x.repo === 'case-study-repo');
  const second = mergeProjects(repos, custom, settings, profile).find((x) => x.repo === 'case-study-repo');
  assert.equal(first.title, 'My Custom Title');
  assert.equal(first.lead, 'Custom lead');
  assert.equal(first.caseStudy, 'Detailed case study');
  assert.deepEqual(first, second);
  assert.equal(first.art, 'paper');
});

test('scenario 11: contact fixture updates flow through to visible rows', () => {
  const custom = structuredClone(contactData);
  custom.platforms.find((p) => p.id === 'youtube').url = 'https://www.youtube.com/@tkantighosh4';
  custom.platforms[0].email = 'new-address@example.com';
  custom.platforms[0].url = 'mailto:new-address@example.com';
  const rows = buildContact(custom, settings);
  assert.equal(rows.length, 5);
  assert.equal(rows[0].email, 'new-address@example.com');
  assert.equal(rows.find((r) => r.id === 'youtube').url, 'https://www.youtube.com/@tkantighosh4');
});

test('scenario 12: empty contact URL hides the platform', () => {
  const rows = buildContact(contactData, settings);
  assert.equal(rows.some((r) => r.id === 'youtube'), false);
  assert.deepEqual(rows.map((r) => r.name), ['Gmail', 'GitHub', 'LinkedIn', 'Medium']);
});

test('scenario 13: 100 repos and 200 skills remain usable without duplicates', () => {
  const repos = { repos: Array.from({ length: 100 }, (_, i) => ({ id: String(800000000 + i), name: 'scale-repo-' + i, description: 'Scale fixture ' + i, language: 'Rust', stars: i, forks: 0, topics: [], pushedAt: '2026-12-01T00:00:00Z' })) };
  const skills = structuredClone(skillsData);
  for (let i = 0; i < 200; i++) skills.skills.push({ id: 'scale-' + i, name: 'Scale Skill ' + i, categoryId: skills.categories[i % skills.categories.length].id, iconId: 'sbom', order: 100 + i, visible: true });
  const t0 = performance.now();
  const projects = mergeProjects(repos, overrides, settings, profile);
  const sheets = groupSkills(skills, settings);
  const work = buildWork({ profile, projects, writing: [], info: infoData.items, settings });
  const elapsed = performance.now() - t0;
  assert.equal(new Set(projects.map((p) => p.repo)).size, projects.length);
  assert.equal(new Set(work.map((w) => w.id)).size, work.length);
  assert.ok(sheets.length >= 30);
  assert.ok(elapsed < 1500, `model transform took ${elapsed}ms`);
});

test('writing merge dedupes canonical URL, preserves historical entries and pinned order', () => {
  const gen = { articles: [
    { feedId: 'm1', title: 'First post', canonicalUrl: 'https://medium.com/@tkantighosh4/first', date: '2026-11-01T00:00:00Z', excerpt: 'One' },
    { feedId: 'm2', title: 'Second post', canonicalUrl: 'https://medium.com/@tkantighosh4/second', date: '2026-12-01T00:00:00Z', excerpt: 'Two' }
  ] };
  const merged = mergeWriting(writingData, gen, settings);
  assert.equal(merged.length, 4);
  assert.equal(merged.filter((a) => a.source === 'medium').length, 2);
  const pinned = structuredClone(writingData); pinned.articles[0].pinned = true;
  assert.equal(mergeWriting(pinned, gen, settings)[0].id, 'evidence');
});

test('statsModel normalises legacy and extended keys with null for unavailable', () => {
  const s = statsModel({ generatedAt: '2026-12-30T10:43:47Z', stats: { commits: 219, followers: 5 }, monthly: [{ month: '2026-12', contributions: 40 }] });
  assert.equal(s.counts.find((c) => c.key === 'commits').value, 219);
  assert.equal(s.counts.find((c) => c.key === 'longestStreak'), undefined);
  assert.equal(s.weekly, null);
  assert.equal(s.monthly.length, 1);
});

test('counterValue reaches exact final value from zero and from previous snapshot', () => {
  assert.equal(counterValue(0, 219, 0), 0);
  assert.equal(counterValue(0, 219, .5), 192);
  assert.equal(counterValue(0, 219, 1), 219);
  assert.equal(counterValue(219, 250, 1), 250);
  assert.equal(safeJsonParse('{bad', { ok: true }).ok, true);
});
