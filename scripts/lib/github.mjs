import { fetchJson, fetchWithRetry } from './http.mjs';

const API = 'https://api.github.com';
const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');

function ghHeaders(token) {
  const h = { Accept: 'application/vnd.github+json', 'User-Agent': 'tuhin-portfolio-sync', 'X-GitHub-Api-Version': '2022-11-28' };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

export async function gql(token, query, variables = {}) {
  if (!token) throw new Error('GITHUB_TOKEN is required for GraphQL statistics');
  const r = await fetchWithRetry('https://api.github.com/graphql', {
    headers: { ...ghHeaders(token), 'Content-Type': 'application/json' },
    timeoutMs: 25000,
    tries: 3,
    method: 'POST',
    payload: JSON.stringify({ query, variables })
  });
  if (r.body?.errors?.length) throw new Error(`GraphQL: ${r.body.errors.map((e) => e.message).join('; ')}`);
  return r.body?.data;
}

async function paginate(path, token, maxPages = 20) {
  const out = [];
  for (let page = 1; page <= maxPages; page++) {
    const sep = path.includes('?') ? '&' : '?';
    const batch = await fetchJson(`${API}${path}${sep}per_page=100&page=${page}`, { headers: ghHeaders(token) });
    if (!Array.isArray(batch)) break;
    out.push(...batch);
    if (batch.length < 100) break;
  }
  return out;
}

function mapRepo(r) {
  if (!r || !r.name) return null;
  return {
    id: String(r.id), name: r.name, full_name: r.full_name,
    url: r.html_url, description: r.description || '',
    language: r.language || '', topics: r.topics || [],
    stars: r.stargazers_count ?? 0, forks: r.forks_count ?? 0,
    openIssues: r.open_issues_count ?? 0,
    license: r.license?.spdx_id || '',
    homepage: r.homepage || '',
    createdAt: r.created_at || '', pushedAt: r.pushed_at || '', updatedAt: r.updated_at || '',
    archived: Boolean(r.archived), fork: Boolean(r.fork), private: Boolean(r.private),
    visibility: r.visibility || 'public',
    latestRelease: null
  };
}

export async function fetchRepos({ token = '', username = 'tuhin-kanti-ghosh', withReleases = true } = {}) {
  const raw = await paginate(`/users/${encodeURIComponent(username)}/repos?type=owner&sort=updated`, token);
  const repos = raw.map(mapRepo).filter(Boolean);
  if (withReleases) {
    const eligible = repos.filter((r) => !r.private && !r.archived && !r.fork);
    for (let i = 0; i < eligible.length; i += 6) {
      await Promise.all(eligible.slice(i, i + 6).map(async (r) => {
        try {
          const rel = await fetchJson(`${API}/repos/${encodeURIComponent(username)}/${encodeURIComponent(r.name)}/releases/latest`, { headers: ghHeaders(token), tries: 1 });
          if (rel?.tag_name) r.latestRelease = { tag: rel.tag_name, name: rel.name || '', url: rel.html_url, publishedAt: rel.published_at || '' };
        } catch { /* No published release is normal. */ }
      }));
    }
  }
  return { generatedAt: nowIso(), username, repos };
}

const CONTRIB_QUERY = `query($login:String!){
  user(login:$login){
    login name followers{totalCount} following{totalCount}
    repositories(first:100, ownerAffiliations:OWNER, orderBy:{field:UPDATED_AT, direction:DESC}){totalCount nodes{name stargazerCount forkCount pushedAt isArchived isFork isPrivate primaryLanguage{name color} languages(first:10, orderBy:{field:SIZE, direction:DESC}){edges{size node{name color}}}}}
    contributionsCollection{
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      totalRepositoriesWithContributedCommits
      contributionCalendar{totalContributions weeks{contributionDays{date contributionCount contributionLevel}}}
    }
    pullRequests(states:[OPEN,MERGED,CLOSED], first:1){totalCount}
    issues(states:[OPEN,CLOSED], first:1){totalCount}
  }
  viewer{login}
}`;

function streaks(days) {
  let current = 0, longest = 0, run = 0;
  for (const d of days) {
    if (Number(d.contributionCount) > 0) { run++; longest = Math.max(longest, run); }
    else run = 0;
  }
  // Current streak counts from the most recent day backwards, allowing today to be zero.
  let started = false;
  for (let i = days.length - 1; i >= 0; i--) {
    const n = Number(days[i].contributionCount);
    if (n > 0) { current++; started = true; }
    else if (started) break;
  }
  return { currentStreak: current, longestStreak: longest };
}

export async function fetchStats({ token, username = 'tuhin-kanti-ghosh', previous = {} } = {}) {
  const data = await gql(token, CONTRIB_QUERY, { login: username });
  const u = data?.user;
  if (!u) throw new Error('GitHub user not found in GraphQL response');
  const cal = u.contributionsCollection?.contributionCalendar;
  const weeks = cal?.weeks || [];
  const days = weeks.flatMap((w) => w.contributionDays || []);
  const repos = u.repositories?.nodes || [];
  const mergedQuery = `query($login:String!){user(login:$login){pullRequests(states:[MERGED],first:1){totalCount}}}`;
  const mergedData = await gql(token, mergedQuery, { login: username });
  const prsMerged = mergedData?.user?.pullRequests?.totalCount ?? 0;
  const starsEarned = repos.reduce((n, r) => n + Number(r.stargazerCount || 0), 0);
  const forksReceived = repos.reduce((n, r) => n + Number(r.forkCount || 0), 0);
  const monthlyMap = new Map();
  for (const d of days) {
    const key = String(d.date).slice(0, 7);
    monthlyMap.set(key, (monthlyMap.get(key) || 0) + Number(d.contributionCount || 0));
  }
  const monthly = [...monthlyMap.entries()].map(([month, contributions]) => ({ month, contributions }));
  const weekly = days.slice(-7).map((d) => ({ date: d.date, contributions: Number(d.contributionCount || 0) }));
  const calendar = weeks.slice(-53).map((w) => ({
    days: (w.contributionDays || []).map((d) => ({
      date: d.date, count: Number(d.contributionCount || 0),
      level: ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'].indexOf(d.contributionLevel)
    }))
  }));
  const langMap = new Map();
  for (const r of repos) {
    if (r.isPrivate || r.isArchived || r.isFork) continue;
    for (const e of r.languages?.edges || []) {
      const name = e?.node?.name;
      if (!name) continue;
      const prev = langMap.get(name) || { name, color: e.node.color || '#ef4f24', bytes: 0 };
      prev.bytes += Number(e.size || 0);
      langMap.set(name, prev);
    }
  }
  const langTotal = [...langMap.values()].reduce((n, l) => n + l.bytes, 0) || 1;
  const languages = [...langMap.values()].sort((a, b) => b.bytes - a.bytes).slice(0, 10)
    .map((l) => ({ name: l.name, color: l.color, percent: Math.round((l.bytes / langTotal) * 1000) / 10 }));
  const { currentStreak, longestStreak } = streaks(days);
  const topRepos = repos.filter((r) => !r.isPrivate && !r.isArchived && !r.isFork)
    .sort((a, b) => b.stargazerCount - a.stargazerCount || String(b.pushedAt).localeCompare(String(a.pushedAt)))
    .slice(0, 8).map((r) => ({ name: r.name, stars: r.stargazerCount, language: r.primaryLanguage?.name || '' }));

  const previousCounts = previous.stats || {};
  const trend = {};
  for (const key of ['contributions', 'starsEarned', 'followers', 'publicRepos', 'prsMerged']) {
    const old = previousCounts[key];
    if (Number.isFinite(old) && Number.isFinite(({ contributions: cal?.totalContributions, starsEarned, followers: u.followers?.totalCount, publicRepos: u.repositories?.totalCount, prsMerged })[key])) {
      trend[key] = (({ contributions: cal?.totalContributions, starsEarned, followers: u.followers?.totalCount, publicRepos: u.repositories?.totalCount, prsMerged })[key] - old);
    }
  }

  return {
    generatedAt: nowIso(), username,
    stats: {
      contributions: Number(cal?.totalContributions ?? 0),
      commits: Number(cal?.totalContributions ?? 0), // legacy key: contributionCalendar total
      prsOpened: Number(u.pullRequests?.totalCount ?? 0),
      prsMerged,
      issuesOpened: Number(u.issues?.totalCount ?? 0),
      issuesClosed: null,
      starsEarned,
      stars: starsEarned, // legacy key: stars received
      forksReceived,
      followers: Number(u.followers?.totalCount ?? 0),
      following: Number(u.following?.totalCount ?? 0),
      publicRepos: Number(u.repositories?.totalCount ?? 0),
      currentStreak, longestStreak
    },
    trend,
    monthly, weekly, calendar, languages, topRepos,
    recentActivity: repos.filter((r) => !r.isPrivate).sort((a, b) => String(b.pushedAt).localeCompare(String(a.pushedAt)))
      .slice(0, 8).map((r) => ({ name: r.name, pushedAt: r.pushedAt, language: r.primaryLanguage?.name || '' })),
    coverage: {
      calendarDays: days.length, calendarWeeks: weeks.length,
      languageRepos: repos.filter((r) => !r.isPrivate && !r.isArchived && !r.isFork).length,
      note: 'Contribution calendar days are GitHub UTC calendar days; timezone Asia/Kolkata is used only for display.'
    },
    range: { from: days[0]?.date || null, to: days[days.length - 1]?.date || null, timezone: 'Asia/Kolkata' },
    streakNote: 'Streaks follow GitHub UTC calendar-day boundaries (weeks start Sunday), not Asia/Kolkata local midnight.'
  };
}
