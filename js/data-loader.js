// Defensive JSON loading: a malformed file never blanks the built-in content.
const FILES = [
  'data/profile', 'data/settings', 'data/skills', 'data/certifications',
  'data/projects', 'data/writing', 'data/generated/medium', 'data/contact',
  'data/info', 'repos', 'stats'
];

export async function loadAll(onItem = () => {}) {
  const raw = {};
  const errors = [];
  await Promise.all(FILES.map(async (file) => {
    try {
      const res = await fetch(`./${file}.json`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`${res.status}`);
      const data = await res.json();
      if (!data || typeof data !== 'object') throw new Error('not an object');
      raw[file] = data;
    } catch (err) {
      errors.push({ file, message: String(err?.message || err) });
    }
  }));
  const defaults = {
    'data/settings': { visibleSections: {}, skillCategoryOrder: [], projects: {}, contact: {}, stats: {} },
    'data/profile': {}, 'data/skills': { categories: [], skills: [] },
    'data/certifications': { certifications: [] }, 'data/projects': { overrides: {} },
    'data/writing': { articles: [] }, 'data/generated/medium': { articles: [] },
    'data/contact': { platforms: [] }, 'data/info': { items: [] },
    repos: { repos: [] }, stats: { stats: {} }
  };
  for (const [file, fallback] of Object.entries(defaults)) {
    const ok = Boolean(raw[file]);
    if (!ok) raw[file] = fallback;
    onItem(file, raw[file], ok);
  }
  return { raw, errors };
}
