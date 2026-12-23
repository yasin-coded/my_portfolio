import assert from 'node:assert/strict';
import test from 'node:test';
import { buildContributionWeeks } from './githubContributions.js';

test('buildContributionWeeks returns 7 rows per week column', () => {
  const contributions = [
    { date: '2025-01-05', count: 1, level: 1 },
    { date: '2025-01-06', count: 2, level: 2 },
  ];
  const { weeks } = buildContributionWeeks(contributions);
  assert.ok(weeks.length >= 1);
  for (const week of weeks) {
    assert.equal(week.length, 7);
  }
});

test('buildContributionWeeks fills missing days with zero', () => {
  const contributions = [{ date: '2025-06-15', count: 4, level: 3 }];
  const { weeks } = buildContributionWeeks(contributions);
  const flat = weeks.flat();
  const hit = flat.find((d) => d.date === '2025-06-15');
  assert.equal(hit?.count, 4);
  assert.ok(flat.some((d) => d.count === 0));
});