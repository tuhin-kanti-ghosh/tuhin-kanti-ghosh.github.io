import { fetchRepos } from './lib/github.mjs';
import { readJson, writeIfChanged, ROOT } from './lib/data.mjs';

export async function updateProjects({ token = process.env.GITHUB_TOKEN || '', username } = {}) {
  const settings = readJson('data/settings.json', {});
  const profile = readJson('data/profile.json', {});
  const login = username || profile.githubUsername || settings.stats?.username || 'tuhin-kanti-ghosh';
  const result = await fetchRepos({ token, username: login });
  const changed = writeIfChanged('repos.json', result);
  return { changed, count: result.repos.length, file: 'repos.json', root: ROOT };
}

if (process.argv[1]?.endsWith('update-projects.mjs')) {
  updateProjects().then((r) => console.log(`repos: ${r.count} fetched, ${r.changed ? 'updated' : 'unchanged'}`))
    .catch((err) => { console.error(`repos sync failed: ${err.message}`); process.exitCode = 1; });
}
