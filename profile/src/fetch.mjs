// Pulls live numbers from the GitHub GraphQL API. Private repo names never leave this file:
// only counts and aggregated language sizes are kept from private repos.
const API = 'https://api.github.com/graphql';

async function gql(token, query, variables) {
  const res = await fetch(API, {
    method: 'POST',
    headers: { authorization: `bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'profile-readme' },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(`GraphQL: ${JSON.stringify(json.errors || json).slice(0, 300)}`);
  return json.data;
}

const YEAR_Q = `query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){
  contributionsCollection(from:$from,to:$to){
    totalCommitContributions totalPullRequestContributions totalIssueContributions restrictedContributionsCount
    contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount } } }
  }}}`;

const USER_Q = `query($login:String!){user(login:$login){
  createdAt followers{totalCount}
  pullRequests(states:MERGED){totalCount}
  repositories(first:100, ownerAffiliations:OWNER, isFork:false, orderBy:{field:PUSHED_AT,direction:DESC}){
    totalCount
    nodes{ name description url homepageUrl isPrivate stargazerCount pushedAt
      primaryLanguage{name color}
      languages(first:12, orderBy:{field:SIZE,direction:DESC}){ edges{ size node{name color} } } }
  }}}`;

export async function fetchStats(token, login) {
  const u = (await gql(token, USER_Q, { login })).user;
  const start = new Date(u.createdAt);
  const now = new Date();
  const days = new Map();
  const years = [];
  let commits = 0, prs = 0, issues = 0;
  for (let y = start.getUTCFullYear(); y <= now.getUTCFullYear(); y++) {
    const from = new Date(Math.max(Date.UTC(y, 0, 1), start.getTime())).toISOString();
    const to = new Date(Math.min(Date.UTC(y, 11, 31, 23, 59, 59), now.getTime())).toISOString();
    const c = (await gql(token, YEAR_Q, { login, from, to })).user.contributionsCollection;
    years.push({ year: y, total: c.contributionCalendar.totalContributions });
    commits += c.totalCommitContributions; prs += c.totalPullRequestContributions; issues += c.totalIssueContributions;
    for (const w of c.contributionCalendar.weeks) for (const d of w.contributionDays) days.set(d.date, d.contributionCount);
  }
  // Last 365 days, for the heatmap and the monthly bars
  const lastYear = (await gql(token, YEAR_Q, { login, from: new Date(now - 364 * 864e5).toISOString(), to: now.toISOString() }))
    .user.contributionsCollection.contributionCalendar;
  const calendar = lastYear.weeks.map(w => w.contributionDays.map(d => [d.date, d.contributionCount]));

  const langs = {};
  for (const r of u.repositories.nodes) for (const e of r.languages.edges) {
    langs[e.node.name] ??= { size: 0, color: e.node.color };
    langs[e.node.name].size += e.size;
  }
  const publicRepos = u.repositories.nodes.filter(r => !r.isPrivate).map(r => ({
    name: r.name, description: r.description, url: r.url, homepage: r.homepageUrl || null,
    stars: r.stargazerCount, pushedAt: r.pushedAt.slice(0, 10),
    lang: r.primaryLanguage?.name || null, langColor: r.primaryLanguage?.color || null,
  }));

  return {
    createdAt: u.createdAt.slice(0, 10),
    followers: u.followers.totalCount,
    mergedPRs: u.pullRequests.totalCount,
    repoCount: u.repositories.totalCount,
    stars: publicRepos.reduce((s, r) => s + r.stars, 0),
    totals: { all: years.reduce((s, y) => s + y.total, 0), commits, prs, issues, lastYear: lastYear.totalContributions },
    years,
    days: [...days.entries()].sort(),
    calendar,
    languages: Object.entries(langs).map(([name, v]) => ({ name, ...v })).sort((a, b) => b.size - a.size),
    publicRepos,
  };
}
