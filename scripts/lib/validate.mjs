import fs from 'node:fs';
import path from 'node:path';
import { ROOT, readJson, listPublicFiles } from './data.mjs';
import { isHttpUrl, isSafeAssetPath } from '../../js/lib/util.js';

const DATA_FILES = [
  ['data/profile.json', 'profile.schema.json'],
  ['data/settings.json', 'settings.schema.json'],
  ['data/skills.json', 'skills.schema.json'],
  ['data/certifications.json', 'certifications.schema.json'],
  ['data/projects.json', 'projects.schema.json'],
  ['data/writing.json', 'writing.schema.json'],
  ['data/generated/medium.json', 'medium.schema.json'],
  ['data/contact.json', 'contact.schema.json'],
  ['data/info.json', 'info.schema.json'],
  ['repos.json', 'repos.schema.json'],
  ['stats.json', 'stats.schema.json']
];

const IMAGE_EXT = /\.(webp|png|jpe?g|gif|svg)$/i;
const DOC_EXT = /\.(pdf|png|jpe?g|webp)$/i;
const SAFE_DATE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/;

function typeMatches(value, type) {
  const types = Array.isArray(type) ? type : [type];
  return types.some((t) => {
    if (t === 'null') return value === null;
    if (t === 'array') return Array.isArray(value);
    if (t === 'object') return value !== null && typeof value === 'object' && !Array.isArray(value);
    if (t === 'number') return typeof value === 'number' && Number.isFinite(value);
    return typeof value === t;
  });
}

export function validateNode(value, schema, file, at, errors) {
  if (!schema) return;
  const err = (msg) => errors.push({ file, path: at, message: msg });
  if (schema.enum && !schema.enum.includes(value)) err(`expected one of ${schema.enum.join(', ')}`);
  if (schema.type && !typeMatches(value, schema.type)) { err(`expected ${JSON.stringify(schema.type)}`); return; }
  if (schema.minLength && typeof value === 'string' && value.length < schema.minLength) err(`shorter than ${schema.minLength}`);
  if (schema.pattern && typeof value === 'string' && !new RegExp(schema.pattern).test(value)) err(`does not match ${schema.pattern}`);
  if (schema.format === 'uri-reference' && typeof value === 'string' && value && !(isHttpUrl(value) || isSafeAssetPath(value) || value.startsWith('mailto:'))) {
    err('invalid URL or local asset path');
  }
  if (Array.isArray(value) && schema.items) {
    value.forEach((item, i) => validateNode(item, schema.items, file, `${at}[${i}]`, errors));
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const key of schema.required || []) if (!(key in value)) err(`missing required "${key}"`);
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value)) if (!schema.properties?.[key]) err(`unexpected property "${key}"`);
    }
    for (const [key, sub] of Object.entries(schema.properties || {})) {
      if (key in value) validateNode(value[key], sub, file, at ? `${at}.${key}` : key, errors);
    }
  }
}

export function checkAsset(value, file, at, errors, warnings, ext = IMAGE_EXT) {
  if (!value) return;
  if (isHttpUrl(value)) {
    if (!/^https:\/\//.test(value)) warnings.push({ file, path: at, message: 'non-HTTPS external asset' });
    return;
  }
  if (!isSafeAssetPath(value)) { errors.push({ file, path: at, message: 'unsafe asset path' }); return; }
  if (!ext.test(value)) { errors.push({ file, path: at, message: 'unsupported asset format' }); return; }
  if (!fs.existsSync(path.join(ROOT, value))) errors.push({ file, path: at, message: `missing asset ${value}` });
}

export function validateAll() {
  const errors = [], warnings = [], counts = {};
  const parsed = {};
  for (const [file, schemaFile] of DATA_FILES) {
    const full = path.join(ROOT, file);
    let data;
    try { data = JSON.parse(fs.readFileSync(full, 'utf8')); }
    catch (e) { errors.push({ file, path: '', message: `invalid JSON: ${e.message}` }); continue; }
    parsed[file] = data;
    const schema = readJson(`schemas/${schemaFile}`);
    validateNode(data, schema, file, '', errors);
  }
  const publicFiles = listPublicFiles();
  const publicSet = new Set(publicFiles);

  // Semantic checks on valid structures.
  const skills = parsed['data/skills.json'];
  if (skills?.skills) {
    const ids = new Set(), catIds = new Set();
    for (const c of skills.categories || []) {
      if (catIds.has(c.id)) errors.push({ file: 'data/skills.json', path: 'categories', message: `duplicate category id ${c.id}` });
      catIds.add(c.id);
    }
    for (const [i, s] of skills.skills.entries()) {
      const at = `skills[${i}]`;
      if (ids.has(s.id)) errors.push({ file: 'data/skills.json', path: at, message: `duplicate skill id ${s.id}` });
      ids.add(s.id);
      if (!catIds.has(s.categoryId)) errors.push({ file: 'data/skills.json', path: at, message: `unknown categoryId ${s.categoryId}` });
      if (s.iconId && !/^[a-z0-9-]+$/i.test(s.iconId)) errors.push({ file: 'data/skills.json', path: at, message: 'invalid iconId' });
      if (s.proficiency !== null && s.proficiency !== undefined && (Number(s.proficiency) < 0 || Number(s.proficiency) > 100)) {
        errors.push({ file: 'data/skills.json', path: at, message: 'proficiency out of range' });
      }
      if (s.years !== null && s.years !== undefined && Number(s.years) < 0) errors.push({ file: 'data/skills.json', path: at, message: 'negative years' });
      for (const p of s.relatedProjects || []) {
        if (typeof p !== 'string' || !/^[A-Za-z0-9_.-]+$/.test(p)) errors.push({ file: 'data/skills.json', path: at, message: `invalid related project ${p}` });
      }
    }
    counts.skills = skills.skills.length; counts.skillCategories = skills.categories?.length || 0;
    if (!skills.skills.length) warnings.push({ file: 'data/skills.json', path: 'skills', message: 'empty skills collection' });
  }
  const certs = parsed['data/certifications.json'];
  if (certs?.certifications) {
    const ids = new Set();
    for (const [i, c] of certs.certifications.entries()) {
      const at = `certifications[${i}]`;
      if (ids.has(c.id)) errors.push({ file: 'data/certifications.json', path: at, message: `duplicate cert id ${c.id}` });
      ids.add(c.id);
      for (const key of ['issueDate', 'expiryDate', 'examDate']) if (c[key] && !SAFE_DATE.test(c[key])) errors.push({ file: 'data/certifications.json', path: at, message: `invalid ${key}` });
      if (c.credentialId && c.status !== 'completed') errors.push({ file: 'data/certifications.json', path: at, message: 'credentialId only valid for completed certifications' });
      if (c.credentialUrl && c.status !== 'completed') errors.push({ file: 'data/certifications.json', path: at, message: 'credentialUrl only valid for completed certifications' });
      checkAsset(c.image, 'data/certifications.json', `${at}.image`, errors, warnings);
      checkAsset(c.pdf || c.certificatePdf, 'data/certifications.json', `${at}.pdf`, errors, warnings, DOC_EXT);
      if (c.privateDocument && (c.status === 'completed')) warnings.push({ file: 'data/certifications.json', path: at, message: 'private certificate document — confirm before publishing' });
    }
    counts.certifications = certs.certifications.length;
    if (!certs.certifications.length) warnings.push({ file: 'data/certifications.json', path: 'certifications', message: 'empty certifications collection (Upcoming card renders)' });
  }
  const projects = parsed['data/projects.json'];
  if (projects?.overrides) {
    const repos = parsed['repos.json']?.repos || [];
    const knownIds = new Set(repos.map((r) => String(r.id)));
    const knownNames = new Set(repos.map((r) => String(r.name)));
    for (const [id, o] of Object.entries(projects.overrides)) {
      const at = `overrides.${id}`;
      if (o.repoId && String(o.repoId) !== id) errors.push({ file: 'data/projects.json', path: at, message: 'repoId key mismatch' });
      if (knownIds.size && !knownIds.has(id) && !knownNames.has(o.repoName)) warnings.push({ file: 'data/projects.json', path: at, message: 'override has no matching repo in repos.json' });
      checkAsset(o.artwork, 'data/projects.json', `${at}.artwork`, errors, warnings);
      for (const [i, s] of (o.screenshots || []).entries()) checkAsset(s, 'data/projects.json', `${at}.screenshots[${i}]`, errors, warnings);
      if (o.featuredPosition !== undefined && o.featuredPosition !== null && !Number.isInteger(o.featuredPosition)) errors.push({ file: 'data/projects.json', path: at, message: 'featuredPosition must be an integer' });
    }
    counts.projectOverrides = Object.keys(projects.overrides).length;
  }
  const writing = parsed['data/writing.json'];
  const medium = parsed['data/generated/medium.json'];
  if (writing?.articles || medium?.articles) {
    const urls = new Set(), ids = new Set();
    for (const [src, arr] of [['data/writing.json', writing.articles || []], ['data/generated/medium.json', medium.articles || []]]) {
      for (const [i, a] of arr.entries()) {
        const at = `articles[${i}]`;
        const key = String(a.canonicalUrl || a.link || '').toLowerCase().replace(/[?#].*$/, '').replace(/\/+$/, '');
        if (key && urls.has(key)) warnings.push({ file: src, path: at, message: `duplicate canonical URL ${key}` });
        if (key) urls.add(key);
        if (a.feedId && ids.has(a.feedId)) warnings.push({ file: src, path: at, message: `duplicate feed id ${a.feedId}` });
        if (a.feedId) ids.add(a.feedId);
        if (a.date && !SAFE_DATE.test(a.date)) errors.push({ file: src, path: at, message: 'invalid date' });
        checkAsset(a.cover, src, `${at}.cover`, errors, warnings);
      }
    }
    counts.articles = (writing.articles?.length || 0) + (medium.articles?.length || 0);
  }
  const contact = parsed['data/contact.json'];
  if (contact?.platforms) {
    if (new Set(contact.platforms.map((p) => p.id)).size !== contact.platforms.length) errors.push({ file: 'data/contact.json', path: 'platforms', message: 'duplicate platform ids' });
    counts.contactPlatforms = contact.platforms.length;
  }
  const info = parsed['data/info.json'];
  if (info?.items && new Set(info.items.map((i) => i.id)).size !== info.items.length) errors.push({ file: 'data/info.json', path: 'items', message: 'duplicate info ids' });
  const repos = parsed['repos.json'];
  if (repos?.repos) {
    if (new Set(repos.repos.map((r) => r.name)).size !== repos.repos.length) errors.push({ file: 'repos.json', path: 'repos', message: 'duplicate repo names' });
    counts.repos = repos.repos.length;
  }
  const stats = parsed['stats.json'];
  if (stats?.generatedAt && !SAFE_DATE.test(stats.generatedAt)) errors.push({ file: 'stats.json', path: 'generatedAt', message: 'invalid generatedAt' });

  // Asset references from index.html and CSS.
  const index = fs.existsSync(path.join(ROOT, 'index.html')) ? fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8') : '';
  for (const m of index.matchAll(/(?:src|href)="((?:art|assets|css|js)\/[^"#?]+)"/g)) {
    if (!publicSet.has(m[1])) errors.push({ file: 'index.html', path: m[1], message: 'missing referenced file' });
  }
  for (const f of ['data/profile.json', 'data/settings.json', 'index.html']) {
    if (!publicSet.has(f)) errors.push({ file: f, path: '', message: 'required file missing' });
  }
  if (publicFiles.some((f) => f.startsWith('_local-admin/'))) errors.push({ file: '_local-admin', path: '', message: 'admin directory in public file list' });

  return { ok: errors.length === 0, errors, warnings, counts };
}
