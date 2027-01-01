// Localhost-only admin server. Uses existing git/gh auth; never sends GitHub tokens to the browser.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ROOT, git, listPublicFiles } from '../scripts/lib/data.mjs';
import { validateAll } from '../scripts/lib/validate.mjs';
import { publish, pendingChanges } from '../scripts/lib/publish.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(HERE, 'public');
const PORT = Number(process.env.ADMIN_PORT || 8787);
const HOST = '127.0.0.1';
const SESSIONS = new Map();
const DATA_FILES = {
  profile: 'data/profile.json', settings: 'data/settings.json', skills: 'data/skills.json',
  certifications: 'data/certifications.json', projects: 'data/projects.json',
  writing: 'data/writing.json', medium: 'data/generated/medium.json',
  contact: 'data/contact.json', info: 'data/info.json', stats: 'stats.json', repos: 'repos.json'
};
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.json': 'application/json; charset=utf-8', '.pdf': 'application/pdf' };
const UPLOAD_DIRS = { icons: 'assets/icons', certificates: 'assets/certificates', 'project-covers': 'assets/project-covers', images: 'assets/images' };
const UPLOAD_EXT = /\.(png|jpe?g|webp|gif|svg|pdf|mp4|woff2)$/i;
const MAX_UPLOAD = 10 * 1024 * 1024;

const send = (res, code, body, type = 'application/json; charset=utf-8', extra = {}) => {
  const payload = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra });
  res.end(payload);
};
const readBody = (req, limit = 12 * 1024 * 1024) => new Promise((resolve, reject) => {
  const chunks = []; let size = 0;
  req.on('data', (c) => { size += c.length; if (size > limit) { reject(new Error('Payload too large')); req.destroy(); } else chunks.push(c); });
  req.on('end', () => resolve(Buffer.concat(chunks)));
  req.on('error', reject);
});
const runCmd = (cmd, args) => new Promise((resolve) => {
  const p = spawn(cmd, args, { cwd: ROOT, env: process.env });
  let log = '';
  p.stdout.on('data', (d) => { log += d; });
  p.stderr.on('data', (d) => { log += d; });
  p.on('close', (status) => resolve({ status, log: log.slice(-20000) }));
});

function requireSession(req, res) {
  const cookie = String(req.headers.cookie || '');
  const sid = cookie.match(/(?:^|;\s*)admin_sid=([a-f0-9]+)/)?.[1];
  const session = SESSIONS.get(sid);
  const host = String(req.headers.host || '');
  if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(host)) { send(res, 403, { error: 'Host not allowed' }); return null; }
  if (!session) { send(res, 401, { error: 'Session expired; reload admin' }); return null; }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = String(req.headers.origin || `http://${host}`);
    if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(origin)) { send(res, 403, { error: 'Origin not allowed' }); return null; }
    const token = String(req.headers['x-csrf-token'] || '');
    if (!crypto.timingSafeEqual(Buffer.from(token.padEnd(64, ' ')), Buffer.from(session.csrf.padEnd(64, ' ')))) {
      send(res, 403, { error: 'CSRF token mismatch' }); return null;
    }
  }
  return session;
}

function assetRefs() {
  const texts = listPublicFiles().filter((f) => /\.(json|html|css|js)$/.test(f))
    .map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
  return texts;
}

function listAssets() {
  const refs = assetRefs();
  const out = [];
  for (const dir of Object.values(UPLOAD_DIRS)) {
    const full = path.join(ROOT, dir);
    if (!fs.existsSync(full)) continue;
    for (const e of fs.readdirSync(full, { withFileTypes: true })) {
      if (!e.isFile()) continue;
      const rel = `${dir}/${e.name}`;
      out.push({ path: rel, bytes: fs.statSync(path.join(full, e.name)).size, used: refs.includes(rel) });
    }
  }
  for (const rel of listPublicFiles().filter((f) => f.startsWith('art/'))) {
    out.push({ path: rel, bytes: fs.statSync(path.join(ROOT, rel)).size, used: refs.includes(rel) });
  }
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

async function handleApi(req, res, url) {
  const p = url.pathname;
  if (p === '/api/session' && req.method === 'GET') {
    const sid = crypto.randomBytes(16).toString('hex');
    const csrf = crypto.randomBytes(24).toString('hex');
    SESSIONS.set(sid, { csrf, at: Date.now() });
    for (const [k, v] of SESSIONS) if (Date.now() - v.at > 12 * 3600 * 1000) SESSIONS.delete(k);
    send(res, 200, { csrf, branch: git(['rev-parse', '--abbrev-ref', 'HEAD']).stdout.trim(), root: ROOT, node: process.version },
      'application/json; charset=utf-8', { 'Set-Cookie': `admin_sid=${sid}; HttpOnly; SameSite=Strict; Path=/` });
    return;
  }
  if (!requireSession(req, res)) return;

  if (p === '/api/overview' && req.method === 'GET') {
    const check = validateAll();
    const head = git(['log', '-1', '--format=%h|%s|%aI']).stdout.trim();
    const [hash, subject, date] = head.split('|');
    send(res, 200, {
      validation: { ok: check.ok, errors: check.errors, warnings: check.warnings },
      counts: check.counts,
      changes: pendingChanges().length,
      commit: { hash, subject, date },
      branch: git(['rev-parse', '--abbrev-ref', 'HEAD']).stdout.trim(),
      adminUrl: `http://127.0.0.1:${PORT}/`,
      previewUrl: `http://127.0.0.1:${PORT}/preview/`,
      liveUrl: 'https://tuhin-kanti-ghosh.github.io/'
    });
    return;
  }
  const dataMatch = p.match(/^\/api\/data\/([a-z-]+)$/);
  if (dataMatch) {
    const name = dataMatch[1];
    const file = DATA_FILES[name];
    if (!file) { send(res, 404, { error: 'Unknown data file' }); return; }
    if (req.method === 'GET') {
      try { send(res, 200, JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'))); }
      catch (e) { send(res, 200, { _error: `Invalid JSON: ${e.message}`, _raw: fs.readFileSync(path.join(ROOT, file), 'utf8') }); }
      return;
    }
    if (req.method === 'PUT') {
      let obj;
      try { obj = JSON.parse((await readBody(req)).toString('utf8')); }
      catch (e) { send(res, 400, { error: `Invalid JSON: ${e.message}` }); return; }
      const before = fs.readFileSync(path.join(ROOT, file), 'utf8');
      fs.writeFileSync(path.join(ROOT, file), JSON.stringify(obj, null, 2) + '\n', 'utf8');
      const check = validateAll();
      if (!check.ok) {
        fs.writeFileSync(path.join(ROOT, file), before, 'utf8');
        send(res, 422, { error: 'Validation failed; change not saved', errors: check.errors });
        return;
      }
      send(res, 200, { ok: true, file, warnings: check.warnings });
      return;
    }
  }
  if (p === '/api/sync' && req.method === 'POST') {
    const r = await runCmd(process.execPath, ['scripts/sync.mjs']);
    send(res, r.status === 0 ? 200 : 502, { ok: r.status === 0, log: r.log });
    return;
  }
  if (p === '/api/validate' && req.method === 'POST') {
    send(res, 200, validateAll());
    return;
  }
  if (p === '/api/assets' && req.method === 'GET') { send(res, 200, { assets: listAssets() }); return; }
  if (p === '/api/assets/upload' && req.method === 'POST') {
    const kind = String(url.searchParams.get('kind') || 'images');
    const name = String(url.searchParams.get('name') || '');
    const dir = UPLOAD_DIRS[kind];
    if (!dir || !UPLOAD_EXT.test(name) || /[/\\]|\.\./.test(name)) { send(res, 400, { error: 'Invalid upload target' }); return; }
    const buf = await readBody(req, MAX_UPLOAD);
    if (!buf.length) { send(res, 400, { error: 'Empty upload' }); return; }
    const safe = path.basename(name).replace(/[^A-Za-z0-9._-]/g, '-');
    const rel = `${dir}/${safe}`;
    fs.mkdirSync(path.join(ROOT, dir), { recursive: true });
    fs.writeFileSync(path.join(ROOT, rel), buf);
    send(res, 200, { ok: true, path: rel, bytes: buf.length });
    return;
  }
  if (p === '/api/assets/remove' && req.method === 'POST') {
    const body = JSON.parse((await readBody(req)).toString('utf8'));
    const rel = String(body.path || '');
    const confirm = body.confirm === true;
    if (!confirm) { send(res, 400, { error: 'Removal requires explicit confirmation' }); return; }
    const allowed = listAssets().find((a) => a.path === rel);
    if (!allowed) { send(res, 404, { error: 'Asset not found' }); return; }
    if (allowed.used) { send(res, 409, { error: 'Asset is still referenced; update references first' }); return; }
    fs.unlinkSync(path.join(ROOT, rel));
    send(res, 200, { ok: true, removed: rel });
    return;
  }
  if (p === '/api/history' && req.method === 'GET') {
    const lines = git(['log', '-30', '--format=%H|%h|%s|%aI']).stdout.trim().split('\n').filter(Boolean);
    const commits = lines.map((line) => {
      const [full, short, subject, date] = line.split('|');
      const files = git(['show', '--pretty=format:', '--name-only', short]).stdout.trim().split('\n').filter(Boolean);
      return { full, short, subject, date, files, url: `https://github.com/tuhin-kanti-ghosh/tuhin-kanti-ghosh.github.io/commit/${full}` };
    });
    send(res, 200, { commits });
    return;
  }
  if (p === '/api/publish' && req.method === 'POST') {
    const body = JSON.parse((await readBody(req)).toString('utf8'));
    if (body.confirm !== true) { send(res, 400, { error: 'Publish requires explicit confirmation' }); return; }
    try {
      const r = publish({ message: String(body.message || ''), allowedFiles: Array.isArray(body.files) ? body.files : null, push: body.push !== false });
      send(res, r.ok ? 200 : 409, r);
    } catch (e) { send(res, 409, { ok: false, error: e.message }); }
    return;
  }
  if (p === '/api/rollback' && req.method === 'POST') {
    const body = JSON.parse((await readBody(req)).toString('utf8'));
    if (body.confirm !== true || !/^[a-f0-9]{7,40}$/.test(String(body.hash || ''))) {
      send(res, 400, { error: 'Rollback requires confirmation and a valid commit hash' }); return;
    }
    const r = await runCmd('git', ['revert', '--no-edit', body.hash]);
    if (r.status !== 0) { send(res, 409, { ok: false, error: 'git revert failed', log: r.log }); return; }
    const pushed = body.push === true ? await runCmd('git', ['push', 'origin', 'HEAD:' + git(['rev-parse', '--abbrev-ref', 'HEAD']).stdout.trim()]) : { status: 0, log: 'Local only' };
    send(res, 200, { ok: true, log: r.log, pushed: pushed.status === 0, pushLog: pushed.log });
    return;
  }
  if (p === '/api/deploy-status' && req.method === 'GET') {
    try {
      const r = await fetch('https://api.github.com/repos/tuhin-kanti-ghosh/tuhin-kanti-ghosh.github.io/actions/runs?per_page=5', {
        headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'tuhin-local-admin' }
      });
      const data = r.ok ? await r.json() : null;
      send(res, 200, { runs: data?.workflow_runs?.map((x) => ({ name: x.name, status: x.status, conclusion: x.conclusion, createdAt: x.created_at, htmlUrl: x.html_url, headSha: x.head_sha })) || null });
    } catch { send(res, 200, { runs: null }); }
    return;
  }
  send(res, 404, { error: 'Not found' });
}

function servePreview(req, res, url) {
  const publicFiles = new Set(listPublicFiles());
  let rel;
  try { rel = decodeURIComponent(url.pathname).replace(/^\/preview\/?/, '') || 'index.html'; }
  catch { send(res, 400, 'Bad request', 'text/plain'); return; }
  if (rel.includes('..') || !publicFiles.has(rel)) { send(res, 404, 'Not found', 'text/plain'); return; }
  const full = path.join(ROOT, rel);
  try {
    const data = fs.readFileSync(full);
    res.writeHead(200, { 'Content-Type': MIME[path.extname(rel).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(data);
  } catch { send(res, 404, 'Not found', 'text/plain'); }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${HOST}:${PORT}`);
    if (url.pathname.startsWith('/api/')) { await handleApi(req, res, url); return; }
    if (url.pathname.startsWith('/preview/')) {
      const host = String(req.headers.host || '');
      if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(host)) { send(res, 403, 'Forbidden', 'text/plain'); return; }
      servePreview(req, res, url); return;
    }
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/i.test(String(req.headers.host || ''))) { send(res, 403, 'Forbidden', 'text/plain'); return; }
    const rel = url.pathname === '/' ? 'index.html' : url.pathname.replace(/^\/+/, '');
    if (rel.includes('..')) { send(res, 404, 'Not found', 'text/plain'); return; }
    const full = path.join(PUBLIC, rel);
    if (!full.startsWith(PUBLIC + path.sep) || !fs.existsSync(full) || !fs.statSync(full).isFile()) { send(res, 404, 'Not found', 'text/plain'); return; }
    send(res, 200, fs.readFileSync(full), MIME[path.extname(full).toLowerCase()] || 'application/octet-stream');
  } catch (err) { send(res, 500, { error: err.message }); }
});

server.listen(PORT, HOST, () => {
  console.log(`Local portfolio admin: http://${HOST}:${PORT}/ (localhost only)`);
});
server.on('error', (e) => { console.error(`Admin failed to start: ${e.message}`); process.exitCode = 1; });
