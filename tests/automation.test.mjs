import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { updateProjects } from '../scripts/update-projects.mjs';
import { updateMedium } from '../scripts/update-medium.mjs';
import { parseRss, fetchMedium } from '../scripts/lib/medium.mjs';
import { meaningfulChange, listPublicFiles, ROOT } from '../scripts/lib/data.mjs';
import { validateAll, validateNode, checkAsset } from '../scripts/lib/validate.mjs';
import { loadAll } from '../js/data-loader.js';

const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

async function withFailingFetch(fn) {
  const original = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('simulated network outage'); };
  try { return await fn(); } finally { globalThis.fetch = original; }
}

test('scenario 8: GitHub API failure preserves repos.json untouched', async () => {
  const before = read('repos.json');
  await assert.rejects(() => withFailingFetch(() => updateProjects({ token: 'test', username: 'tuhin-kanti-ghosh' })), /simulated network outage/);
  assert.equal(read('repos.json'), before);
});

test('scenario 9: Medium RSS failure preserves generated articles', async () => {
  const before = read('data/generated/medium.json');
  await assert.rejects(() => withFailingFetch(() => updateMedium()), /simulated network outage/);
  assert.equal(read('data/generated/medium.json'), before);
});

test('scenario 10: animated counters reach exact target within 800–1600 ms', async () => {
  const queues = [];
  const prevRaf = globalThis.requestAnimationFrame;
  const prevPerf = globalThis.performance;
  const prevMatch = globalThis.matchMedia;
  globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
  globalThis.requestAnimationFrame = (fn) => { queues.push(fn); return queues.length; };
  globalThis.performance = { now: () => 0 };
  const { animateCounter } = await import('../js/animations.js');
  const el = { textContent: '0', dataset: {} };
  animateCounter(el, 219, 900, 55);
  assert.equal(queues.length, 1);
  queues.shift()(0);
  assert.equal(el.textContent, '0');
  queues.shift()(1000);
  assert.equal(el.textContent, '219');
  assert.equal(el.dataset.animatedValue, '219');
  animateCounter(el, 250, 900, 0);
  queues.shift()(1000);
  assert.equal(el.textContent, '250');
  globalThis.requestAnimationFrame = prevRaf;
  globalThis.performance = prevPerf;
  globalThis.matchMedia = prevMatch;
});

test('scenario 14: malformed JSON and missing assets degrade gracefully', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async (url) => ({
    ok: true,
    json: async () => {
      if (String(url).includes('profile')) return { fullName: 'Tuhin Kanti Ghosh' };
      throw new SyntaxError('Unexpected token in JSON');
    }
  });
  try {
    const { raw, errors } = await loadAll();
    assert.ok(errors.length > 0);
    assert.equal(raw['data/profile'].fullName, 'Tuhin Kanti Ghosh');
    assert.ok(Array.isArray(raw['data/skills'].categories));
  } finally { globalThis.fetch = original; }
  const errs = [], warns = [];
  checkAsset('assets/images/does-not-exist.png', 'test.json', 'field', errs, warns);
  assert.equal(errs.length, 1);
  validateNode({ name: 42 }, { type: 'object', properties: { name: { type: 'string' } } }, 'test.json', '', errs);
  assert.equal(errs.length, 2);
});

test('scenario 15: admin files never appear in the published file list', () => {
  const files = listPublicFiles();
  assert.ok(!files.some((f) => f.startsWith('_local-admin/')));
  assert.ok(!files.some((f) => f.startsWith('node_modules/') || f.includes('/.git/')));
  assert.ok(files.includes('index.html'));
  assert.ok(files.includes('data/profile.json'));
});

test('scenario 16: animated profile README kit stays untouched and outside portfolio artifact', () => {
  const kit = '/home/tuhin/github-profile/Tuhin-Animated-Profile/kit';
  assert.ok(fs.existsSync(kit));
  const files = listPublicFiles();
  assert.ok(!files.some((f) => /animated-profile|profile-gif/i.test(f)), 'no animated README assets in portfolio');
  const readme = path.join(ROOT, 'README.md');
  if (fs.existsSync(readme)) assert.ok(!/Tuhin-Animated-Profile|<img[^>]+\.gif/i.test(fs.readFileSync(readme, 'utf8')));
});

test('RSS parser extracts only permitted Medium covers and canonical links', () => {
  const xml = `<?xml version="1.0"?><rss><channel><item>
    <title>Testing <![CDATA[Cloud]]></title>
    <link>https://medium.com/@tkantighosh4/testing-cloud</link>
    <guid>medium-guid-1</guid><pubDate>Tue, 01 Dec 2026 10:00:00 GMT</pubDate>
    <description><![CDATA[<p>A short excerpt.</p>]]></description>
    <content:encoded><![CDATA[<p>${'word '.repeat(440)}</p>]]></content:encoded>
    <category>Security</category><dc:creator>Tuhin Kanti Ghosh</dc:creator>
    <media:content url="https://miro.medium.com/v2/resize:fit:1400/1.png"/>
  </item></channel></rss>`;
  const [a] = parseRss(xml);
  assert.equal(a.title, 'Testing Cloud');
  assert.equal(a.canonicalUrl, 'https://medium.com/@tkantighosh4/testing-cloud');
  assert.equal(a.excerpt, 'A short excerpt.');
  assert.equal(a.readingTime, 2);
  assert.equal(a.author, 'Tuhin Kanti Ghosh');
  assert.deepEqual(a.categories, ['Security']);
  assert.match(a.cover, /^https:\/\/miro\.medium\.com\//);
});

test('Medium sync preserves historical feed entries dropped from RSS', async () => {
  const previous = { username: 'tkantighosh4', feedUrl: 'https://medium.com/feed/@tkantighosh4', articles: [
    { feedId: 'm1', title: 'First post', canonicalUrl: 'https://medium.com/@tkantighosh4/first', date: '2026-11-01T00:00:00Z' },
    { feedId: 'm2', title: 'Second post', canonicalUrl: 'https://medium.com/@tkantighosh4/second', date: '2026-12-01T00:00:00Z' }
  ] };
  const xml = `<?xml version="1.0"?><rss><channel><item><title>Second post</title><link>https://medium.com/@tkantighosh4/second</link><guid>m2</guid><pubDate>Tue, 01 Dec 2026 10:00:00 GMT</pubDate><description>Second</description></item></channel></rss>`;
  const orig = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, status: 200, headers: new Map(), text: async () => xml });
  try {
    const out = await fetchMedium({ previous, preserveHistorical: true });
    assert.equal(out.articles.length, 2);
    assert.ok(out.articles.some((a) => a.title === 'First post'));
  } finally { globalThis.fetch = orig; }
});

test('meaningful change detection ignores generatedAt only', () => {
  assert.equal(meaningfulChange({ generatedAt: 'a', stats: { commits: 1 } }, { generatedAt: 'b', stats: { commits: 1 } }), false);
  assert.equal(meaningfulChange({ generatedAt: 'a', stats: { commits: 1 } }, { generatedAt: 'b', stats: { commits: 2 } }), true);
});

test('validator passes on shipped data and reports no errors', () => {
  const r = validateAll();
  assert.equal(r.ok, true, JSON.stringify(r.errors));
});
