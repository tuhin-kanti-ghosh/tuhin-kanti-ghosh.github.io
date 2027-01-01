import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import { ROOT } from '../scripts/lib/data.mjs';

const PORT = 18791;
const BASE = `http://127.0.0.1:${PORT}`;

async function waitUp() {
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(`${BASE}/api/session`); if (r.ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error('admin server did not start');
}

test('localhost admin enforces host, session and CSRF, and hides admin from preview', async () => {
  const child = spawn(process.execPath, ['_local-admin/server.mjs'], {
    cwd: ROOT, env: { ...process.env, ADMIN_PORT: String(PORT) }, stdio: 'pipe'
  });
  try {
    await waitUp();
    const badHost = await new Promise((resolve, reject) => {
      const req = http.request({ hostname: '127.0.0.1', port: PORT, path: '/api/overview', headers: { Host: 'evil.example' } }, (res) => {
        res.resume(); res.on('end', () => resolve(res.statusCode));
      });
      req.on('error', reject); req.end();
    });
    assert.equal(badHost, 403);
    const noSession = await fetch(`${BASE}/api/overview`);
    assert.equal(noSession.status, 401);

    const s = await fetch(`${BASE}/api/session`);
    const cookie = s.headers.get('set-cookie').split(';')[0];
    const { csrf } = await s.json();
    const h = { Cookie: cookie, 'X-CSRF-Token': csrf };

    const ok = await fetch(`${BASE}/api/overview`, { headers: h });
    assert.equal(ok.status, 200);
    const overview = await ok.json();
    assert.equal(overview.validation.ok, true);
    assert.equal(overview.adminUrl, `${BASE}/`);

    const noCsrf = await fetch(`${BASE}/api/validate`, { method: 'POST', headers: { Cookie: cookie }, body: '{}' });
    assert.equal(noCsrf.status, 403);
    const badOrigin = await fetch(`${BASE}/api/validate`, { method: 'POST', headers: { ...h, Origin: 'https://evil.example' }, body: '{}' });
    assert.equal(badOrigin.status, 403);

    const preview = await fetch(`${BASE}/preview/`);
    assert.equal(preview.status, 200);
    const html = await preview.text();
    assert.match(html, /js\/main\.js/);
    const adminLeak = await fetch(`${BASE}/preview/_local-admin/server.mjs`);
    assert.equal(adminLeak.status, 404);
    const adminJs = await fetch(`${BASE}/preview/_local-admin/public/app.js`);
    assert.equal(adminJs.status, 404);
  } finally {
    child.kill('SIGTERM');
    await new Promise((r) => child.on('close', r));
  }
});
