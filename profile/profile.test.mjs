import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { shares, streaks, example } from './metrics.mjs';
import { collect, pullStatus } from './fetch.mjs';
import { esc, pixel } from './art.mjs';

const read = file => readFile(new URL('../' + file, import.meta.url), 'utf8');
const config = JSON.parse(await read('profile/config.json'));
const calendar = counts => counts.map((count, i) => ({
  date: new Date(Date.UTC(2024, 1, 27 + i)).toISOString().slice(0, 10), count
}));

test('language rounding uses exactly 100 cells, even for ties and small languages', () => {
  assert.deepEqual(shares({b:1,a:1,c:1}).map(x => x.percent), [34,33,33]);
  const groups = shares({a:30,b:18,c:10,d:8,e:6,f:5,g:4,h:3});
  assert.equal(groups.length, 6);
  assert.equal(groups.at(-1).name, 'Other');
  assert.equal(groups.reduce((sum, g) => sum + g.percent, 0), 100);
  assert.deepEqual(shares({}), []);
});

test('streaks cross leap day and keep the earliest tied run', () => {
  const s = streaks(calendar([1,2,0,1,1,0]));
  assert.deepEqual(s, {current:2,longest:2,start:0,end:4,total:5});
  assert.equal(streaks(calendar([1,0,0])).current, 0);
  assert.equal(streaks(calendar([0,0])).longest, 0);
  assert.equal(streaks(calendar([0,1,1,1])).current, 3);
  assert.throws(() => streaks(calendar([1,2,3]).filter((_,i) => i !== 1)), /continuous/);
});

test('fetch accumulates pages without counting the contribution calendar twice', async () => {
  const snapshot = await collect('demo', async ({cursor}) => ({
    followers: {totalCount:1},
    contributionsCollection: {
      totalCommitContributions: 12, totalPullRequestContributions: 2, totalIssueContributions: 0,
      contributionCalendar: {weeks:[{contributionDays:example('demo').days.map(d => ({
        date:d.date, contributionCount:d.count
      }))}]}
    },
    repositories: {
      pageInfo: {hasNextPage: !cursor, endCursor: 'second'},
      nodes: [{stargazerCount:cursor ? 7 : 0, languages:{
        edges:[{size: 100, node:{name:'Python'}}],pageInfo:{hasNextPage:false}
      }}]
    }
  }));
  assert.equal(snapshot.stars, 7);
  assert.equal(snapshot.repos, 2);
  assert.equal(snapshot.languages.Python, 200);
  assert.equal(snapshot.days.length, 365);
  assert.equal(snapshot.commits, 12);
});

test('a closed PR only reads as merged when GitHub supplies a merge date', async () => {
  for (const [state, draft, merged_at, expected] of [
    ['open', false, null, 'Open'], ['open', true, null, 'Draft'],
    ['closed', false, null, 'Closed'], ['closed', false, '2026-01-01', 'Merged']
  ]) {
    const response = { state, draft, merged_at, user: { login: config.username } };
    const status = await pullStatus(config.contribution, config.username, 'test', async () => Response.json(response));
    assert.equal(status, expected);
  }
});

test('unknown or unrelated PRs do not get a status label', async () => {
  const check = response => pullStatus(config.contribution, config.username, 'test', async () => response);
  assert.equal(await check(new Response(null, { status: 403 })), null);
  assert.equal(await check(Response.json({ state: 'open', user: {login: 'other'} })), null);
});

test('pixel initials stay separate and SVG labels escape markup', () => {
  assert.equal(pixel('SS', 5, 0), false);
  assert.equal(pixel('SS', 7, 0), true);
  assert.equal(esc('A&B<>'), 'A&amp;B&lt;&gt;');
});

test('all cards are paired, accessible, self-contained and readable without motion', async () => {
  const md = await read('README.md');
  const files = [...md.matchAll(/\.\/profile\/cards\/([\w-]+\.svg)/g)].map(m => m[1]);
  assert.equal(new Set(files).size, (9 + config.demos.length + config.projects.length + config.links.length) * 2);
  assert.equal((md.match(/<picture>/g) || []).length * 2, files.length);
  assert.equal((md.match(/ alt="[^"]+"/g) || []).length * 2, files.length);
  for (const file of files) {
    const svg = await read('profile/cards/' + file);
    assert.match(svg, /prefers-reduced-motion:no-preference/);
    assert.match(svg, /data:font\/woff;base64,/);
    assert.doesNotMatch(svg, /<script|<foreignObject|href=|url\(http/);
    // A valid embedded font can contain the literal string "NaN" in base64.
    const markup = svg.replace(/data:font\/woff;base64,[A-Za-z0-9+/=]+/g, '');
    assert.doesNotMatch(markup, /NaN|undefined|Infinity/);
    if (process.env.GITHUB_ACTIONS) assert.doesNotMatch(svg, /Sample data/);
    const image = await sharp(Buffer.from(svg)).metadata();
    assert.equal(image.format, 'svg');
    assert.ok([1280,630,300].includes(image.width));
  }
});

test('demos, repositories, contribution and contact methods are separate links', async () => {
  const md = await read('README.md');
  const urls = [...md.matchAll(/<a href="([^"]+)">/g)].map(m => m[1]);
  assert.deepEqual(urls, [
    ...config.demos.map(d => esc(d.url)),
    ...config.projects.map(p => 'https://github.com/' + config.username + '/' + p.repo),
    `https://github.com/${config.contribution.repo}/pull/${config.contribution.number}`,
    ...config.links.map(([, , href]) => esc(href))
  ]);
  assert.ok(urls.every(url => /^(https:\/\/|mailto:)/.test(url)));
  assert.ok(md.includes(esc(config.intro)));
  assert.ok(md.indexOf('project-1-dark') < md.indexOf('stats-dark'));
});
