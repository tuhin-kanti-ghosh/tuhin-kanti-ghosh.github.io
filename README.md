# Tuhin Kanti Ghosh — Portfolio

Static GitHub Pages portfolio driven by JSON data files. The visual design, motion and artwork come from the `Tuhin-GitHub-Pages` design: `#e4e5e7` background, Caveat signature, vertical 3D card deck, horizontal category shelves, animated reading views and the red pixel contact portrait. No frameworks, build step for the browser, external icon CDNs or backend.

## Layout

- `index.html` — shell, inline SVG symbol registry, SEO/OG/JSON-LD, noscript fallback, `js/main.js` module entry
- `css/main.css` — preserved original design CSS; `fonts.css`, `animations.css`, `responsive.css` — additions
- `js/` — `main.js`, `data-loader.js`, `navigation.js`, `animations.js`, `details.js`, `projects.js`, `skills.js`, `certifications.js`, `statistics.js`, `writing.js`, `contact.js`, `state.js`, `lib/{util,model}.js`
- `data/` — `profile.json`, `skills.json`, `certifications.json`, `projects.json` (repo-ID keyed overrides), `writing.json`, `contact.json`, `info.json`, `settings.json`, `generated/medium.json`
- `repos.json`, `stats.json` — automated GitHub snapshots
- `art/`, `assets/` — bundled artwork, local Caveat font, uploaded certificates/screenshots/icons
- `scripts/` — Node automation, validation, static server, build and publish helpers
- `schemas/` — JSON schemas for manual and generated data
- `tests/` — 16-scenario Node test suite
- `_local-admin/` — private localhost-only admin dashboard (Jekyll ignores underscore directories; never published)
- `.github/workflows/stats.yml` — scheduled data refresh every ~6 hours

## Commands

```bash
npm run dev       # local static portfolio at http://127.0.0.1:4173/
npm run admin     # localhost-only admin at http://127.0.0.1:8787/
npm run sync      # refresh GitHub repos/stats and Medium RSS
npm run validate  # validate all data files, schemas, refs and assets
npm run test      # run the 25-test / 16-scenario suite
npm run build     # validate + syntax-check every published script
npm run preview   # public-file-only preview at http://127.0.0.1:4174/
npm run publish   # validate, stage approved public files, commit, push
```

## Docs

- [Content management](docs/CONTENT-MANAGEMENT.md)
- [Admin guide](docs/ADMIN-GUIDE.md)
- [Automation](docs/AUTOMATION.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)
