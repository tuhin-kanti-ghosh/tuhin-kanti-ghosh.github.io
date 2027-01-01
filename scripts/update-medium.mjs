import { fetchMedium } from './lib/medium.mjs';
import { readJson, writeIfChanged } from './lib/data.mjs';

export async function updateMedium() {
  const settings = readJson('data/settings.json', {});
  const previous = readJson('data/generated/medium.json', { articles: [] });
  const result = await fetchMedium({
    feedUrl: settings.medium?.feedUrl || 'https://medium.com/feed/@tkantighosh4',
    previous,
    preserveHistorical: settings.medium?.preserveHistorical !== false
  });
  const changed = writeIfChanged('data/generated/medium.json', result);
  return { changed, count: result.articles.length, file: 'data/generated/medium.json' };
}

if (process.argv[1]?.endsWith('update-medium.mjs')) {
  updateMedium().then((r) => console.log(`medium: ${r.count} articles, ${r.changed ? 'updated' : 'unchanged'}`))
    .catch((err) => { console.error(`medium sync failed: ${err.message}`); process.exitCode = 1; });
}
