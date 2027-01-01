import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const readJson = (file, fallback = null) => {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8')); } catch { return fallback; }
};
export const writeJson = (file, obj) => {
  const full = path.join(ROOT, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, JSON.stringify(obj, null, 2).replace(/\r\n/g, '\n') + '\n', 'utf8');
};

const VOLATILE = new Set(['generatedAt', 'fetchedAt', 'updatedAt', 'checkedAt']);
function stripVolatile(value) {
  if (Array.isArray(value)) return value.map(stripVolatile);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) if (!VOLATILE.has(k)) out[k] = stripVolatile(v);
    return out;
  }
  return value;
}
export const meaningfulChange = (a, b) => JSON.stringify(stripVolatile(a)) !== JSON.stringify(stripVolatile(b));

export function writeIfChanged(file, obj) {
  const existing = readJson(file);
  if (existing && !meaningfulChange(existing, obj)) return false;
  writeJson(file, obj);
  return true;
}

export function git(args, { check = true } = {}) {
  const r = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (check && r.status !== 0) throw new Error(`git ${args[0]} failed: ${(r.stderr || r.stdout || '').trim().slice(0, 600)}`);
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

export function run(args, { cwd = ROOT, check = true } = {}) {
  const r = spawnSync(args[0], args.slice(1), { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (check && r.status !== 0) throw new Error(`${args[0]} failed: ${(r.stderr || r.stdout || '').trim().slice(0, 600)}`);
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' };
}

export const FORBIDDEN_PUBLIC = ['_local-admin', 'node_modules', '.git', 'state', 'uploads'];
export function listPublicFiles() {
  const out = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      const rel = path.relative(ROOT, full).replaceAll('\\', '/');
      if (FORBIDDEN_PUBLIC.includes(entry.name) || rel.startsWith('_local-admin/') || rel.startsWith('node_modules/')) continue;
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) out.push(rel);
    }
  };
  walk(ROOT);
  return out.sort();
}
