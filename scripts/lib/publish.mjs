import { git, listPublicFiles, ROOT } from './data.mjs';
import { validateAll } from './validate.mjs';

export function pendingChanges() {
  const status = git(['status', '--porcelain', '--untracked-files=all']).stdout.trim().split('\n').filter(Boolean);
  return status.map((line) => ({ state: line.slice(0, 2).trim(), file: line.slice(3).replace(/^"|"$/g, '') }));
}

export function publish({ message = '', allowedFiles = null, push = true } = {}) {
  const check = validateAll();
  if (!check.ok) return { ok: false, error: `Validation failed: ${check.errors.length} error(s)`, errors: check.errors };
  const publicSet = new Set(listPublicFiles());
  const changes = pendingChanges().filter((c) => publicSet.has(c.file) && (!allowedFiles || allowedFiles.includes(c.file)));
  if (!changes.length) return { ok: false, error: 'No approved public changes to publish' };
  const rejected = pendingChanges().filter((c) => !publicSet.has(c.file) && (c.file.startsWith('_local-admin/') || /\.(tmp|key|pem|env)$/.test(c.file)));
  if (rejected.length) return { ok: false, error: 'Unpublishable files present in working tree', rejected };

  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD']).stdout.trim();
  git(['fetch', 'origin', branch, '--quiet']);
  const upstream = `origin/${branch}`;
  const behind = Number(git(['rev-list', '--count', `HEAD..${upstream}`]).stdout.trim() || 0);
  if (behind > 0) return { ok: false, error: `Remote ${upstream} is ${behind} commit(s) ahead; pull before publishing` };

  const files = changes.map((c) => c.file);
  git(['add', '--', ...files]);
  const staged = git(['diff', '--cached', '--name-only']).stdout.trim().split('\n').filter(Boolean);
  if (!staged.length) return { ok: false, error: 'Nothing staged after filtering' };
  const msg = message || `chore: update portfolio content (${staged.length} files)`;
  git(['commit', '-m', msg]);
  const hash = git(['rev-parse', '--short', 'HEAD']).stdout.trim();
  let pushed = false;
  if (push) { git(['push', 'origin', `HEAD:${branch}`]); pushed = true; }
  return { ok: true, hash, branch, pushed, files: staged, message: msg, root: ROOT };
}
