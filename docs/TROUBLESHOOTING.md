# Troubleshooting

- **Validation error naming a JSON path** — the path is relative to the file (`skills[3].iconId`); fix in `npm run admin` or the JSON file. Validation is also shown in admin Overview and blocks publish.
- **Missing asset** — upload through admin Assets or point the field at an existing `art/` or `assets/` path. Supported formats: png, jpg, jpeg, webp, gif, svg, mp4, woff2, pdf.
- **Skill icon blank** — `iconId` must match a `#tech-*` symbol in `index.html`, or supply `customSvg`. Admin Skills has an icon search list.
- **A repo is not listed** — private, archived, forks, the profile README repo, the portfolio repo and `hidden`/`hide-from-site` topics are excluded. Add an override with `"include": true` to admit a specific repo manually; never change GitHub topics from the site.
- **Override vanished** — automation writes `repos.json`, not `data/projects.json`. Check the override is keyed by string repo ID in `overrides`.
- **Stats show an old date locally** — GraphQL needs `GITHUB_TOKEN`; local `npm run sync` skips stats and preserves the last good snapshot. In Actions the built-in token refreshes stats every ~6 hours.
- **Medium feed failed** — last `data/generated/medium.json` stays in place; manual `data/writing.json` is untouched. Generated covers are only accepted from `https://miro.medium.com/` or local `assets/`.
- **Publish refused: remote ahead** — pull/rebase first; the publisher never force-pushes.
- **Admin rejects a write (403)** — session expired or cross-origin/CSRF mismatch. Reload `http://127.0.0.1:8787/`; access by a hostname other than `127.0.0.1`/`localhost` is refused.
- **Live page does not update** — check Actions `pages-build-deployment`, then hard-reload; JSON is fetched with `cache: 'no-cache'`.
