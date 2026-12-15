// Largest remainders allocate exactly 100 squares, even with tied languages.
export function shares(languages) {
  const pairs = Object.entries(languages).filter(([, bytes]) => bytes > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en'));
  const sum = xs => xs.reduce((total, [, n]) => total + n, 0);
  if (pairs.length > 6) pairs.splice(5, Infinity, ['Other', sum(pairs.slice(5))]);
  const total = sum(pairs);
  const result = pairs.map(([name, n]) => ({
    name, percent: Math.floor(n * 100 / total), remainder: n * 100 % total
  }));
  const byRemainder = [...result].sort((a, b) => b.remainder - a.remainder);
  const spare = 100 - result.reduce((n, x) => n + x.percent, 0);
  for (let i = 0; i < spare && result.length; i++) byRemainder[i].percent++;
  return result;
}

export function streaks(days) {
  let run = 0, current = 0, longest = 0, start = -1, total = 0;
  days.forEach((day, i) => {
    if (i && Date.parse(day.date) - Date.parse(days[i - 1].date) !== 86400000) {
      throw new Error('Expected a continuous daily calendar');
    }
    if (!Number.isInteger(day.count) || day.count < 0) throw new Error('Bad contribution count');
    total += day.count;
    run = day.count ? run + 1 : 0;
    if (day.count || i < days.length - 1) current = run;
    if (run > longest) {
      longest = run;
      start = i - run + 1;
    }
  });
  // Today may still be in progress. Give yesterday's active streak until midnight.
  const end = days.length - (days.at(-1)?.count ? 1 : 2);
  return { current, longest, start, end, total };
}

export function example(username) {
  const days = Array.from({ length: 365 }, (_, i) => ({
    date: new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10),
    count: (i * 37 % 13) < 8 ? i % 5 + 1 : 0
  }));
  return { username, sample: true, days, commits: 120, prs: 12, issues: 7, stars: 16, repos: 8,
    languages: { JavaScript: 47, Python: 33, HTML: 20 } };
}
