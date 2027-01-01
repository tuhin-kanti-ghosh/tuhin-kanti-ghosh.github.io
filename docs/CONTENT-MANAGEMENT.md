# Content management

All curated content lives in `data/*.json`. Automation writes `repos.json`, `stats.json` and `data/generated/medium.json` only; manual files are never overwritten. Editing through `npm run admin` saves and validates automatically.

## Profile (`data/profile.json`)

`fullName`, `displayName`, `signature` (brand text), `headline`, `shortBio`, `detailedBio`, `education`, `interests`, `specialization`, `currentlyLearning`, `currentProjects`, `location`, `availability`, `openSourceStatus`, `internshipStatus`, `photo`, `portraitArt`, `resumeUrl`, `githubUsername`, `website`, `email`. Empty fields stay out of the About reading view.

## Skills (`data/skills.json`)

Six categories (Cloud Security, Kubernetes & Containers, DevSecOps, Gen AI Security, Languages, Networking & Linux) and 39 skills. Each skill has `id`, `name`, `categoryId`, `iconId`, `customSvg`, `iconColor`, `shortDescription`, `detailedDescription`, `howIUseIt`, `learningStatus`, optional `proficiency`/`years` (never invented), `relatedProjects`, `docsUrl`, `order`, `featured`, `visible`. Icons resolve against the inline `#tech-*` symbol registry; `customSvg` replaces a registry icon. Empty categories are hidden; categories above 9 skills split automatically into `Name — 01/02`, `02/02`. Clicking a glyph opens an animated reading view.

## Certifications (`data/certifications.json`)

Zero completed certifications at baseline; the empty list renders a single generic `Upcoming` card with a subtle hourglass. Add objects with `id`, `title`, `issuer`, `status` (`upcoming` | `in-progress` | `completed`), `description`, `relatedSkills`, `issueDate`, `expiryDate`, `examDate`, `credentialId`, `credentialUrl`, `image`, `pdf`, `progress`, `featured`, `order`, `visible`, `allowDownload`, `privateDocument`. Never write a credential ID, score or verification URL unless confirmed. Completed certificates open a zoomable viewer with verification/download links and related skills. Confirm private documents in admin before publishing.

## Projects (`data/projects.json` + `repos.json`)

`data/projects.json` holds an `overrides` map keyed by string GitHub repo ID; overrides survive every re-sync. Fields: `include`, `displayTitle`, `lead`, `description`, `art`, `artwork`, `backgroundColor`, `typography`, `screenshots`, `intro`, `caseStudy`, `architecture`, `stack`, `status`, `tags`, `demoUrl`, `docsUrl`, `videoUrl`, `benchmarks`, `featured`, `featuredPosition`, `customOrder`, `hidden`, `pinned`, `visible`.

Eligible public repos are sorted pinned → featured → portfolio → recently active → rest, without duplicates. Private, archived, forks, profile README repo, portfolio repo and `hidden`/`hide-from-site` topics are excluded by default; `include: true` on an override admits a manually chosen repo. Uncurated repos receive a deterministic cover from their repo ID (template, language, initials/abstract vector, subtle drift). Custom `artwork` replaces the generated cover. Never edit GitHub repository topics from the site.

## Writing (`data/writing.json` + `data/generated/medium.json`)

Manual articles keep their exact `id`, `title`, `art`, `lead`, `body`, `canonicalUrl`, `date`, `pinned`, `hidden`, `cover`. Medium RSS (`https://medium.com/feed/@tkantighosh4`) is written to `data/generated/medium.json` with title, excerpt, date, permitted `miro.medium.com` or local cover, canonical URL, categories, tags, author and estimated reading time. Merge dedupes canonical URL and feed ID, keeps historical entries dropped from the feed, sorts newest first except pinned, and honours `hidden` on a manual entry to suppress a generated post.

## Contact (`data/contact.json`)

Order: Gmail (`tkantighosh4@gmail.com`, copyable), GitHub, LinkedIn, YouTube (empty URL → hidden), Medium. Rows with empty URLs are hidden when `settings.contact.showEmpty` is false. Red pixel portrait `art/tuhin.webp` and the `.sheet`-adjacent `#contactCard` layout are unchanged.

## Settings (`data/settings.json`)

Title, SEO description, theme, `workOrder`, `cardOrder`, `skillCategoryOrder`, `visibleSections`, animation speed/intensity, project sort and featured count, certification sort, date format, timezone (`Asia/Kolkata`), stats preferences, contact order, hidden/order project topics, Medium feedURL/preserveHistorical, refresh hours, canonical/OG sharing metadata. Everything has a fallback; the site never requires an external config service.
