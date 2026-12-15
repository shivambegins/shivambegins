import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { drawing, pixel, esc } from './art.mjs';
import { shares, streaks, example } from './metrics.mjs';

const dir = new URL('./', import.meta.url);
const config = JSON.parse(await readFile(new URL('config.json', dir)));
const { username, name, monogram, projects, links, about, stack, demos, contribution: pr } = config;
if (!/^[A-Z]{1,8}$/.test(name) || !/^[A-Z]{2}$/.test(monogram)) throw Error('Use 1-8 capital letters and two initials');
const data = await readFile(new URL('data/github.json', dir), 'utf8').then(JSON.parse).catch(error => {
  if (error.code !== 'ENOENT' || process.env.GITHUB_ACTIONS) throw error;
  return example(username);
});
if (data.username !== username) throw Error('Refresh profile data for this username first');
const sample = data.sample ? 'Sample data' : '';
const format = n => n.toLocaleString('en-US');
const days = data.days;
const stats = streaks(days);
const languages = shares(data.languages);
const date = (index, showYear = false) => new Date(days[index].date).toLocaleDateString('en-GB', {
  timeZone: 'UTC', day: '2-digit', month: 'short', ...(showYear ? {year: 'numeric'} : {})
});
const projectURL = p => `https://github.com/${username}/${p.repo}`;
const cards = new Map();
await mkdir(new URL('cards/', dir), { recursive: true });

function wrap(value, limit) {
  const lines = [''];
  for (const word of value.split(' ')) {
    if (lines.at(-1).length + word.length + 1 > limit) lines.push('');
    lines[lines.length - 1] = (lines.at(-1) + ' ' + word).trim();
  }
  if (lines.length > 2) throw new Error('Shorten description: ' + value);
  return lines;
}

for (const mode of ['dark', 'light']) {
  const { c, text, dot, box, group, logo, title, frame } = drawing(mode);
  async function save(id, width, height, alt, body, href = '') {
    cards.set(id, {alt, href});
    const svg = await frame(width, height, alt, body);
    await writeFile(new URL(`cards/${id}-${mode}.svg`, dir), svg);
  }

  // A deterministic pattern keeps the diff quiet on days without changes.
  let header = '';
  for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) {
    const on = pixel(monogram, Math.floor((x - 3) / 3), Math.floor((y - 9) / 3));
    const corner = (x < 2 || x >= 38) && (y < 8 || y >= 32) ||
      (y < 2 || y >= 38) && (x < 8 || x >= 32);
    const shade = on ? 4 + Math.floor((x + 39 - y) / 26) :
      corner ? 3 : (x * 37 + y * 29 + x * y) % 17 < 3 ? 1 : 0;
    header += dot(45 + x * 8, 51 + y * 8, 7, c.layers[shade], 'pop', (x + y) * 15);
  }
  const cols = name.length * 6 - 1;
  const step = Math.min(22, Math.floor(800 / cols));
  for (let y = 0; y < 7; y++) for (let x = 0; x < cols; x++) {
    const left = 427 + x * step, top = 183 + (y - 3) * step;
    const seed = (x * 19 + y * 33 + x * y * 17) % 23;
    header += dot(left, top, step - 3, c.cells[seed < 2 ? 2 : seed < 11 ? 1 : 0]);
    if (pixel(name, x, y)) {
      header += dot(left, top, step - 3, c.cells[4], 'beam', 1150 * x / cols);
    }
  }
  header += text(427, 73, 25, '@' + username, c.red);
  header += text(1230, 73, 23, config.location, c.sub, 'end');
  header += group(text(427, 319, 36, config.role) + text(427, 365, 26, config.tagline, c.sub), 'type', 400);
  await save('header', 1280, 420, [config.fullName, config.role, config.tagline, config.location].join(' · '), header);

  // A separate image per destination keeps the entire card clickable on GitHub.
  const arrow = `<path d="M558 74l28-28m-24 0h24v24" stroke="${c.red}" stroke-width="4" fill="none"/>`;
  for (const [i, demo] of demos.entries()) {
    let symbol = '';
    if (demo.icon === 'trace') {
      [2, 4, 7, 3, 1, 5, 2].forEach((n, x) => {
        for (let y = 0; y < n; y++) {
          symbol += dot(35 + x * 9, 59 + (y - (n - 1) / 2) * 9, 7, c.red, 'pop', x * 112 + y * 36);
        }
      });
    } else {
      symbol = `<path d="M38 36h56v43H64L50 92V79H38Z" stroke="${c.red}" stroke-width="4" stroke-linejoin="round" fill="none"/>`;
      for (let j = 0; j < 3; j++) symbol += dot(49 + j * 13, 53, 8, c.red, 'pop', j * 190);
    }
    const action = symbol + text(126, 55, 29, demo.title) + text(126, 91, 22, demo.hint, c.sub) + arrow;
    await save('demo-' + (i + 1), 630, 126, demo.title + ' · ' + demo.hint, action, demo.url);
  }

  const status = data.pull?.repo === pr.repo && data.pull.number === pr.number ? data.pull.status : null;
  const reference = `${pr.repo} #${pr.number}`;
  const caption = status ? reference + ' · ' + status : reference;
  let patch = title('Open source', caption + '   /   View pull request');
  patch += text(39, 113, 26, pr.summary);
  patch += box(38, 146, 582, 112, c.cells[0], 14) + box(660, 146, 582, 112, c.cells[0], 14);
  patch += text(63, 186, 21, 'BEFORE', c.sub) + text(685, 186, 21, 'WITH PATCH', c.red);
  patch += text(63, 230, 26, pr.before);
  const common = pr.after.startsWith(pr.before) ? pr.before : '';
  // Keep the suffix attached even when an image viewer substitutes a different font.
  const suffix = `<tspan fill="${c.red}">${esc(pr.after.slice(common.length))}</tspan>`;
  const result = text(685, 230, 26, common).replace('</text>', () => suffix + '</text>');
  patch += group(result, 'type', 420);
  await save('contribution', 1280, 294,
    `${caption}. ${pr.summary} Before: ${pr.before}. With patch: ${pr.after}.`,
    patch, `https://github.com/${pr.repo}/pull/${pr.number}`);

  let history = title('git log --graph', config.availability);
  history += box(53, 117, 4, 58 * (about.length - 1), c.cells[2], 2, 'branch', 0);
  about.forEach(([message, stamp], i) => {
    const y = 128 + i * 58;
    const hash = createHash('sha1').update(message).digest('hex').slice(0, 7);
    let line = dot(45, y - 19, 20, i ? c.cells[3] : c.red);
    line += text(92, y, 24, hash, c.red);
    if (!i) line += text(222, y, 23, '(HEAD -> main)', c.sub);
    const x = i ? 222 : 438;
    const size = Math.min(26, Math.floor((1050 - x) / (message.length * .61)));
    line += text(x, y, size, message) + text(1233, y, 24, stamp, c.sub, 'end');
    history += group(line, 'type', i * 330);
  });
  await save('about', 1280, 120 + about.length * 58,
    config.availability + '. ' + about.map(([entry]) => entry).join('. '), history);

  let tiles = title('Tech stack', 'Languages, frameworks and tools');
  stack.forEach(([label, key], i) => {
    const x = 37 + i % 8 * 152, y = 92 + Math.floor(i / 8) * 145;
    tiles += group(box(x, y, 141, 133, c.cells[0], 14) + logo(key, x + 46, y + 21, 49, c.red) +
      text(x + 70, y + 107, label.length >= 10 ? 20 : 22, label, c.text, 'middle'), 'flip', i * 84);
  });
  await save('stack', 1280, 118 + Math.ceil(stack.length / 8) * 145,
    'Tech stack · ' + stack.map(x => x[0]).join(', '), tiles);

  const items = [['Commits', data.commits], ['PRs', data.prs], ['Issues', data.issues],
    ['Stars', data.stars], ['Repos', data.repos]];
  const peak = Math.max(1, ...items.map(x => x[1]));
  let towers = title('Public activity', sample, 630);
  items.forEach(([label, n], i) => {
    const x = 83 + i * 116;
    const count = Math.ceil(Math.log1p(n) / Math.log1p(peak) * 9);
    for (let j = 0; j < 9; j++) for (let k = 0; k < 4; k++) {
      const y = 283 - j * 19;
      towers += dot(x - 37 + k * 19, y, 16, c.cells[0]);
      if (j < count) towers += dot(x - 37 + k * 19, y, 16,
        c.cells[2 + Math.floor(3 * j / count)], 'fall', i * 144 + j * 83 + k * 12);
    }
    towers += box(x - 43, 105, 86, 25, c.card, 3);
    towers += text(x, 104, 26, format(n), c.text, 'middle');
    towers += text(x, 336, 21, label, c.text, 'middle');
  });
  towers += text(37, 386, 20, 'Commits, PRs and issues over the past year', c.sub);
  towers += text(37, 417, 20, 'Stars and repos exclude forks', c.sub);
  await save('stats', 630, 452, [sample, ...items.map(([k,v]) => k + ' ' + v)].filter(Boolean).join(' · '), towers);

  let chart = title('Languages', sample || 'By code size', 630);
  let next = 0;
  languages.forEach(({name, percent}, i) => {
    const color = c.lang[i];
    for (let n = 0; n < percent; n++, next++) {
      chart += dot(36 + next % 10 * 26, 104 + Math.floor(next / 10) * 26, 22, color, 'pop', 12 * next);
    }
    const y = 129 + i * 43;
    chart += dot(322, y - 17, 16, color) +
      text(352, y, Math.min(22, Math.floor(291 / name.length)), name, c.text) +
      text(595, y, 22, percent + '%', c.text, 'end');
  });
  if (!languages.length) chart += text(37, 175, 24, 'No public language data', c.sub);
  chart += text(36, 413, 20, '1 square = 1% of public code, excluding forks', c.sub);
  await save('languages', 630, 452, [sample, 'Languages by byte size',
    ...languages.map(x => x.name + ' ' + x.percent + '%')].filter(Boolean).join(' · '), chart);

  const offset = new Date(days[0].date).getUTCDay();
  const columns = Math.ceil((days.length + offset) / 7);
  const maxCount = Math.max(1, ...days.map(d => d.count));
  const range = date(0, true) + ' - ' + date(days.length - 1, true);
  let calendar = title('Contributions', sample || range);
  let previousLabel = -5;
  days.forEach((d, i) => {
    const column = Math.floor((offset + i) / 7);
    const x = 41 + column * 15, y = 147 + (offset + i) % 7 * 15;
    const dt = new Date(d.date);
    if (dt.getUTCDate() === 1 && column - previousLabel > 3 && column <= columns - 3) {
      calendar += text(x, 123, 18, dt.toLocaleString('en-US', {month:'short',timeZone:'UTC'}), c.sub);
      previousLabel = column;
    }
    const level = Math.ceil(4 * Math.log1p(d.count) / Math.log1p(maxCount));
    const best = i >= stats.start && i < stats.start + stats.longest;
    calendar += dot(x, y, 12, c.cells[level], 'pop', column * 16 + (i % 7) * 12);
    if (best) {
      calendar += group(dot(x, y, 12, c.text) + dot(x + 2, y + 2, 8, c.cells[3]),
        'light', 1100 + (i - stats.start) * Math.min(132, 1100 / stats.longest));
    }
  });
  calendar += text(41, 307, 22, 'Less', c.sub);
  c.cells.forEach((color, i) => { calendar += dot(110 + 23 * i, 289, 18, color); });
  calendar += text(238, 307, 22, 'More', c.sub) + dot(408, 289, 18, c.text) +
    dot(411, 292, 12, c.cells[3]) + text(441, 307, 22, 'Longest streak', c.sub);
  const span = (i, n) => n ? date(i) + ' - ' + date(i + n - 1, true) : 'No active days';
  const countDays = n => n + (n === 1 ? ' day' : ' days');
  calendar += box(876, 95, 2, 216, c.border);
  calendar += text(914, 116, 23, 'Total', c.sub) + text(1239, 116, 30, format(stats.total), c.text, 'end');
  calendar += text(914, 178, 23, 'Current', c.sub) + text(1239, 178, 27, countDays(stats.current), c.text, 'end');
  calendar += text(914, 211, 21, span(stats.end - stats.current + 1, stats.current), c.sub);
  calendar += text(914, 270, 23, 'Longest', c.sub) + text(1239, 270, 27, countDays(stats.longest), c.red, 'end');
  calendar += text(914, 303, 21, span(stats.start, stats.longest), c.sub);
  await save('streak', 1280, 356, [sample, range, stats.total + ' contributions',
    'Current streak ' + countDays(stats.current), 'Longest streak ' + countDays(stats.longest)].filter(Boolean).join(' · '), calendar);

  await save('projects', 1280, 95, 'Featured projects', title('Featured projects', 'Open a repository'));
  for (const [i, item] of projects.entries()) {
    const color = { HTML: '#E34C26', JavaScript: '#F1C84C', 'C++': '#F34B7D' }[item.language] || c.red;
    let card = group(text(33, 60, 33, item.title) +
      `<path d="M565 62l30-30m-26 0h26v26" stroke="${c.red}" stroke-width="4" fill="none"/>`, 'type', 30);
    wrap(item.description, 39).forEach((line, j) => {
      card += group(text(33, 113 + j * 35, 23, line, c.sub), 'type', 210 + j * 120);
    });
    card += dot(34, 207, 16, color) + text(62, 224, 22, item.language);
    card += text(597, 224, 20, item.tags.join(' · '), c.sub, 'end');
    await save('project-' + (i + 1), 630, 264, item.title + ' · ' + item.description, card, projectURL(item));
  }
  for (const [label, key, href] of links) {
    const left = Math.round((300 - 54 - label.length * 17) / 2);
    await save('link-' + key.toLowerCase(), 300, 94, label, group(
      logo(key, left, 28, 38, c.red) + text(left + 55, 57, 27, label), 'flip', 0), href);
  }

  let footer = text(39, 63, 25, '$', c.red) + text(71, 63, 25, 'git push origin main');
  for (let i = 0; i < 23; i++) {
    footer += dot(419 + 21 * i, 45, 16, c.cells[0]) + dot(419 + 21 * i, 45, 16, c.cells[4], 'pop', 54 * i);
  }
  footer += group(text(1236, 63, 25, 'Everything up-to-date', c.text, 'end'), 'type', 1520);
  await save('footer', 1280, 109, 'git push origin main · Everything up-to-date', footer);
}

function picture(id, width, preview = '') {
  const { alt, href } = cards.get(id);
  const base = './profile/cards/' + id;
  const img = `<img width="${width}%" src="${base}-${preview || 'light'}.svg" alt="${esc(alt)}">`;
  const html = preview ? img :
    `<picture><source media="(prefers-color-scheme: dark)" srcset="${base}-dark.svg">${img}</picture>`;
  return href ? `<a href="${esc(href)}">${html}</a>` : html;
}
function markup(preview = '') {
  const buttonWidth = links.length === 4 ? 23 : 32;
  const rows = [['header'], ['intro'], ['demo-1','demo-2'], ['about'], ['projects'],
    ['project-1','project-2'], ['project-3','project-4'], ['contribution'], ['stack'],
    ['stats','languages'], ['streak'], links.map(([, key]) => 'link-' + key.toLowerCase()), ['footer']];
  return rows.map(row => {
    if (row[0] === 'intro') return '<p align="center">' + esc(config.intro) + '</p>';
    const width = row.length === 1 ? 100 : row.length === 2 ? 49 : buttonWidth;
    return '<p align="center">' + row.map(id => picture(id, width, preview)).join(' ') + '</p>';
  }).join('\n\n');
}
await writeFile(new URL('../README.md', dir), '<!-- Generated by profile/render.mjs. Edit profile/config.json. -->\n\n' + markup() + '\n');
if (process.argv.includes('--preview')) {
  await writeFile(new URL('../preview.html', dir), `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Shivam Singh · GitHub profile</title><style>
body{margin:0;font:15px system-ui}section{padding:24px 12px}main{max-width:832px;margin:auto}
#dark{background:#0d1117;color:white}#light{background:white;color:#1f2328}img{vertical-align:middle}
p{margin:0 0 16px}a{color:inherit}nav{display:flex;justify-content:space-between;margin-bottom:24px}
</style>${['dark','light'].map(mode => `<section id="${mode}"><main>
<nav>${mode.toUpperCase()} · @${username} <a href="#${mode === 'dark' ? 'light' : 'dark'}">Switch theme</a></nav>
${markup(mode)}</main></section>`).join('')}</html>`);
}
console.log('Rendered', cards.size * 2, 'SVGs for', username, sample || 'using GitHub data');
