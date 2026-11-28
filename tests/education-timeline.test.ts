import test from 'node:test';
import assert from 'node:assert/strict';
import {
  yearFrom,
  dateRange,
  activeYear,
  sortEducationNewestFirst,
} from '../src/lib/utils/educationTimeline';
import type { Education } from '../src/types';

test('yearFrom returns null for empty or invalid dates', () => {
  assert.equal(yearFrom(undefined), null);
  assert.equal(yearFrom(''), null);
  assert.equal(yearFrom('not-a-date'), null);
  assert.equal(yearFrom('2025-08-01'), 2025);
});

test('dateRange hides missing dates cleanly without stray dashes', () => {
  assert.equal(dateRange({ startDate: '', endDate: undefined, isCurrent: false }), '');
  assert.equal(dateRange({ startDate: '2023-06-01', endDate: '', isCurrent: false }), '2023');
  assert.equal(dateRange({ startDate: '2025-08-01', endDate: undefined, isCurrent: true }), '2025 – Present');
  assert.equal(dateRange({ startDate: '2023-06-01', endDate: '2025-05-01', isCurrent: false }), '2023 – 2025');
});

test('activeYear returns null when entry has no dates and currentYear when isCurrent', () => {
  assert.equal(activeYear({ startDate: '', endDate: undefined, isCurrent: false }, 2026), null);
  assert.equal(activeYear({ startDate: '2025-08-01', endDate: undefined, isCurrent: true }, 2026), 2026);
  assert.equal(activeYear({ startDate: '2023-06-01', endDate: '2025-05-01', isCurrent: false }, 2026), 2025);
});

test('sortEducationNewestFirst orders newest first and places undated entries last', () => {
  const items: Education[] = [
    { id: 'x', institution: 'School', degree: 'Class X', fieldOfStudy: '', startDate: '' },
    { id: 'xii', institution: 'College', degree: 'Class XII', fieldOfStudy: 'PCMB', startDate: '2023-06-01', endDate: '2025-05-01' },
    { id: 'btech', institution: 'Mirai', degree: 'B.Tech', fieldOfStudy: 'AI/ML', startDate: '2025-08-01', isCurrent: true },
  ];

  const sorted = sortEducationNewestFirst(items);
  assert.deepEqual(
    sorted.map((e) => e.id),
    ['btech', 'xii', 'x']
  );
});
