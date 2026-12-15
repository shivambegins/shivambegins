import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const query = `
  query Profile($login: String!, $cursor: String) {
    user(login: $login) {
      followers { totalCount }
      contributionsCollection {
        totalCommitContributions totalPullRequestContributions totalIssueContributions
        contributionCalendar { weeks { contributionDays { date contributionCount } } }
      }
      repositories(first: 40, after: $cursor, ownerAffiliations: [OWNER], privacy: PUBLIC, isFork: false) {
        pageInfo { endCursor hasNextPage }
        nodes {
          stargazerCount
          languages(first: 100, orderBy: {field: SIZE, direction: DESC}) {
            pageInfo { hasNextPage }
            edges { size node { name } }
          }
        }
      }
    }
  }
`;

export async function collect(username, loadPage) {
  let cursor = null;
  let snapshot;
  do {
    const user = await loadPage({ login: username, cursor });
    if (!user) throw new Error('No matching GitHub account');
    const c = user.contributionsCollection;
    snapshot ??= {
      username, followers: user.followers.totalCount,
      days: c.contributionCalendar.weeks.flatMap(w => w.contributionDays.map(d => ({
        date: d.date, count: d.contributionCount
      }))),
      commits: c.totalCommitContributions,
      prs: c.totalPullRequestContributions,
      issues: c.totalIssueContributions,
      repos: 0, stars: 0, languages: Object.create(null)
    };
    const { nodes, pageInfo } = user.repositories;
    for (const repo of nodes) {
      if (repo.languages.pageInfo.hasNextPage) throw new Error('Language result truncated');
      snapshot.repos++;
      snapshot.stars += repo.stargazerCount;
      for (const { size, node } of repo.languages.edges) {
        snapshot.languages[node.name] = (snapshot.languages[node.name] ?? 0) + size;
      }
    }
    cursor = pageInfo.hasNextPage ? pageInfo.endCursor : null;
  } while (cursor);
  if (snapshot.days.length < 365) throw new Error('Incomplete contribution calendar');
  return snapshot;
}

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.log('No GITHUB_TOKEN. Keeping any local snapshot, otherwise rendering labeled examples.');
    return;
  }
  const { username } = JSON.parse(await readFile(new URL('config.json', import.meta.url)));
  const snapshot = await collect(username, async variables => {
    const response = await fetch('https://api.github.com/graphql', {
      method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(30000)
    });
    if (!response.ok) throw new Error('GitHub returned HTTP ' + response.status);
    const { errors, data } = await response.json();
    if (errors?.length) throw new Error(errors.map(e => e.message).join(', '));
    return data.user;
  });
  await mkdir(new URL('data/', import.meta.url), { recursive: true });
  await writeFile(new URL('data/github.json', import.meta.url), JSON.stringify(snapshot));
}

if (resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
