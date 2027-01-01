# Automation

`.github/workflows/stats.yml` is the only scheduled workflow.

- **Schedule:** `17 */6 * * *` (00:17, 06:17, 12:17, 18:17 UTC)
- **Manual:** `workflow_dispatch`
- **Content triggers:** pushes to `main` touching curated `data/*.json`
- **Loop protection:** automated commits carry `[skip ci]`; concurrency group `portfolio-data-sync` with `cancel-in-progress: false`
- **Permissions:** `contents: write` with the built-in `GITHUB_TOKEN`; no token in frontend, JSON or logs

## Steps

`npm run sync` runs three independent steps; a failure in one does not stop the others and never overwrites the last good snapshot:

1. `scripts/update-projects.mjs` — paginated GitHub REST `/users/{login}/repos?type=owner&sort=updated`, full repo metadata, optional latest releases, written to `repos.json`
2. `scripts/update-statistics.mjs` — GitHub GraphQL contributions calendar, PRs opened/merged, issues, public repos, followers/following, stars earned, forks received, current/longest streak, monthly/weekly/calendar, top languages, top starred repos, recent activity; written to `stats.json`. Preserves legacy keys `commits` (total contributions), `prsOpened`, `prsMerged`, `publicRepos`, `stars` (stars received), `followers`. Trend percentages/arrows only come from verified stored snapshots.
3. `scripts/update-medium.mjs` — parses `https://medium.com/feed/@tkantighosh4` into `data/generated/medium.json`, dedupes by canonical URL/feed ID, preserves historical feed entries unless explicitly hidden

`writeIfChanged` compares canonical JSON ignoring `generatedAt`, so no timestamp-only commits occur. After sync the workflow commits only `repos.json`, `stats.json` and `data/generated/medium.json` when meaningful changes exist, pushes to `main` (which triggers Pages deploy), and checks the live URL.

## Streaks and time ranges

Contribution days follow GitHub's UTC calendar-day boundaries (weeks start Sunday), not `Asia/Kolkata` local midnight; `Asia/Kolkata` is used for display only. `stats.json` records `range`, `coverage` (calendar days/weeks, language repo count) and `streakNote`. Unavailable metrics stay `null` rather than being fabricated as zero.
