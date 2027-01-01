import { updateProjects } from './update-projects.mjs';
import { updateStatistics } from './update-statistics.mjs';
import { updateMedium } from './update-medium.mjs';
import { runValidation } from './validate-data.mjs';

export async function syncAll({ commit = false } = {}) {
  const steps = [
    ['projects', updateProjects],
    ['statistics', updateStatistics],
    ['medium', updateMedium]
  ];
  const results = [];
  for (const [name, fn] of steps) {
    try {
      const r = await fn();
      results.push({ name, ok: true, ...r });
      console.log(`[${name}] ${r.skipped ? 'skipped: ' + r.reason : r.changed ? 'updated' : 'unchanged'}`);
    } catch (err) {
      results.push({ name, ok: false, error: err.message });
      console.error(`[${name}] failed: ${err.message}`);
    }
  }
  const validation = runValidation();
  return { results, validation, ok: results.some((r) => r.ok) && validation.ok, commit };
}

if (process.argv[1]?.endsWith('sync.mjs')) {
  syncAll().then((r) => { process.exitCode = r.ok ? 0 : 1; });
}
