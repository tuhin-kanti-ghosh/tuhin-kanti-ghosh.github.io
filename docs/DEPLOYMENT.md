# Deployment

GitHub Pages serves `main` from the repository root (legacy branch-based Pages deploy via `pages-build-deployment`). No `.nojekyll` file is added, so Jekyll ignores `_local-admin/`. A commit to `main` triggers deployment; automated data commits use `[skip ci]` to avoid recursive workflow runs.

## Local verification

```bash
npm run validate
npm run test
npm run build
npm run dev      # http://127.0.0.1:4173/
npm run preview  # http://127.0.0.1:4174/ (public files only)
```

## Publishing

From the admin dashboard (Publish panel) or shell:

```bash
npm run publish
```

This validates, checks upstream, stages only approved public files and pushes with the existing SSH credential. Never force-push or stage `_local-admin/`, temp files, keys or tokens. After push, watch Actions `pages-build-deployment` and check `https://tuhin-kanti-ghosh.github.io/`. On a failed sync or deploy the last good site remains live.

## SEO and performance

`index.html` carries title, description, canonical, theme colour `#e4e5e7`, OG/Twitter metadata with `art/social-preview.png`, `art/t.png` favicon, preloaded local Caveat woff2, `Person` JSON-LD, `sitemap.xml`, `robots.txt` and a noscript fallback. Card transforms use `translate3d`/`scale`; images are `loading="lazy"` in reading views; videos pause when hidden, reduced motion is on, or a dialog covers the deck.
