# Admin guide

```bash
cd /home/tuhin/github-profile/tuhin-kanti-ghosh.github.io
npm run admin
```

Open `http://127.0.0.1:8787/`. The server binds `127.0.0.1` only, rejects foreign `Host` and `Origin` headers, issues a per-session HttpOnly SameSite=Strict cookie and requires a CSRF token on every write. There is no hardcoded password and no GitHub token in the browser; publishing uses the existing local git/SSH authentication. `_local-admin/` begins with an underscore, so Jekyll never publishes it; verify `/admin` 404s on the live site.

## Sections

- **Overview** — validation counts/errors/warnings, pending changes, last commit, quick Sync/Validate/Publish/Preview actions
- **Profile** — every profile field, photo/portrait, resume URL, availability and About preview
- **Projects** — repository table from `repos.json`, refresh, override editor (title, lead, description, cover template/artwork/colours, screenshots, intro, case study, architecture, stack, status, URLs, benchmarks, pin/feature/hide/order), card preview
- **Skills** — category add/edit, skill add/edit/delete/reorder, icon search over local `#tech-*` symbols, custom SVG, related projects, visibility, card preview
- **Certifications** — add/edit/delete/reorder, image/PDF upload, dates/status/progress/visibility, card preview, public preview with private-document confirmation
- **Writing** — Medium RSS sync, local article add/edit/hide/pin/draft, artwork upload, generated feed list
- **GitHub Statistics** — current snapshot, coverage/streak notes, sync trigger, portfolio chart preview
- **Contact** — add/remove/reorder/enable platforms, edit URLs, email, icon, external/copy flags
- **Assets** — upload png/jpg/webp/gif/svg/pdf/mp4/woff2 (≤10 MB) into `assets/{images,icons,project-covers,certificates}/`, size/reference status, explicit-confirm removal of unused assets only
- **Website Settings** — title, SEO, theme, work order, category order, visible sections, animation, sorting, stats/timezone, sharing
- **Preview** — real portfolio components and CSS at desktop 1440×900, laptop 1366×768, tablet 768×1024, mobile portrait 390×844 and mobile landscape 844×390, plus deep links
- **Deployment History** — last 30 commits with files and GitHub links, public Actions status, live link, explicit `git revert` rollback (confirmation required, never rewrites shared history), Publish panel with commit message and confirmation

## Publish flow

Publish validates all data and asset refs, checks the git tree and upstream (`origin/<branch>` must not be ahead), lists staged public files, refuses unpublishable/admin/temp/secret files, commits with a meaningful message and pushes without force. Saved but unpublished edits stay in the working tree if a check fails.

## Rollback

Select a commit in Deployment History, tick the confirmation, optionally push. Rollback runs `git revert --no-edit <hash>` and creates a new commit; it never rewrites shared history.
