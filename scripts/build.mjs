import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, listPublicFiles } from './lib/data.mjs';
import { validateAll } from './lib/validate.mjs';

export function build() {
  const result = validateAll();
  if (!result.ok) throw new Error(`Validation failed with ${result.errors.length} error(s)`);
  const files = listPublicFiles();
  const scripts = files.filter((f) => f.endsWith('.js') || f.endsWith('.mjs'));
  for (const f of scripts) execFileSync(process.execPath, ['--check', path.join(ROOT, f)], { stdio: 'pipe' });
  const index = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  if (!index.includes('type="module" src="js/main.js"')) throw new Error('index.html missing module entry');
  if (files.some((f) => f.startsWith('_local-admin/'))) throw new Error('admin files in public tree');
  return { ok: true, files: files.length, scripts: scripts.length, counts: result.counts, warnings: result.warnings.length };
}

if (process.argv[1]?.endsWith('build.mjs')) {
  try {
    const r = build();
    console.log(`Build OK — ${r.files} public files, ${r.scripts} scripts checked, ${JSON.stringify(r.counts)}, ${r.warnings} warning(s)`);
  } catch (err) { console.error(err.message); process.exitCode = 1; }
}
