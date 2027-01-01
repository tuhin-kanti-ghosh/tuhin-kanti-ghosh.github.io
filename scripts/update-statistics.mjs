import { fetchStats } from './lib/github.mjs';
import { readJson, writeIfChanged } from './lib/data.mjs';

export async function updateStatistics({ token = process.env.GITHUB_TOKEN || '', username } = {}) {
  if (!token) return { skipped: true, reason: 'GITHUB_TOKEN unavailable; last good snapshot preserved' };
  const profile = readJson('data/profile.json', {});
  const login = username || profile.githubUsername || 'tuhin-kanti-ghosh';
  const previous = readJson('stats.json', {});
  const result = await fetchStats({ token, username: login, previous });
  const changed = writeIfChanged('stats.json', result);
  return { skipped: false, changed, file: 'stats.json' };
}

if (process.argv[1]?.endsWith('update-statistics.mjs')) {
  updateStatistics().then((r) => console.log(r.skipped ? `stats: ${r.reason}` : `stats: ${r.changed ? 'updated' : 'unchanged'}`))
    .catch((err) => { console.error(`stats sync failed: ${err.message}`); process.exitCode = 1; });
}
