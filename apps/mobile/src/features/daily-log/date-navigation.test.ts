import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildMonthGrid,
  canGoToNextDay,
  formatDateLabel,
  formatMonthLabel,
  getMonthStart,
  isFutureDate,
  isValidDateString,
  shiftDate,
  shiftMonth,
} from './date-navigation';

const TODAY = '2026-12-01';

test('S4-2.1 shiftDate moves one day back and forward', () => {
  assert.equal(shiftDate(TODAY, -1), '2026-11-30');
  assert.equal(shiftDate(TODAY, 1), '2026-12-02');
  assert.equal(shiftDate(TODAY, 0), TODAY);
  assert.equal(shiftDate(TODAY, -7), '2026-11-24');
});

test('S4-2.1 shiftDate crosses month and year boundaries', () => {
  assert.equal(shiftDate('2026-03-01', -1), '2026-02-28');
  assert.equal(shiftDate('2026-01-31', 1), '2026-02-01');
  assert.equal(shiftDate('2026-01-01', -1), '2025-12-31');
  assert.equal(shiftDate('2025-12-31', 1), '2026-01-01');
});

test('S4-2.1 shiftDate handles Feb 29 in a leap year', () => {
  assert.equal(shiftDate('2028-03-01', -1), '2028-02-29');
  assert.equal(shiftDate('2028-02-28', 1), '2028-02-29');
  assert.equal(shiftDate('2028-02-29', 1), '2028-03-01');
});

test('S4-2.1 shiftDate does not skip or repeat a day across daylight saving changes', () => {
  // US clocks spring forward on 2026-03-08 and fall back on 2026-11-01.
  assert.equal(shiftDate('2026-03-08', 1), '2026-03-09');
  assert.equal(shiftDate('2026-03-09', -1), '2026-03-08');
  assert.equal(shiftDate('2026-11-01', 1), '2026-11-02');
  assert.equal(shiftDate('2026-11-02', -1), '2026-11-01');

  let date = '2026-03-01';
  for (let i = 0; i < 14; i += 1) date = shiftDate(date, 1);
  assert.equal(date, '2026-03-15');
});

test('S4-2.1 shiftDate rejects invalid input', () => {
  assert.throws(() => shiftDate('2026-02-30', 1), RangeError);
  assert.throws(() => shiftDate('not a date', 1), RangeError);
  assert.throws(() => shiftDate(TODAY, 0.5), RangeError);
});

test('S4-2.1 canGoToNextDay is false on today and true on earlier days', () => {
  assert.equal(canGoToNextDay(TODAY, TODAY), false);
  assert.equal(canGoToNextDay(shiftDate(TODAY, 1), TODAY), false);
  assert.equal(canGoToNextDay(shiftDate(TODAY, -1), TODAY), true);
  assert.equal(canGoToNextDay('2025-06-15', TODAY), true);
});

test('S4-2.1 stepping forward from a past day stops at today', () => {
  let date = shiftDate(TODAY, -3);
  let steps = 0;
  while (canGoToNextDay(date, TODAY)) {
    date = shiftDate(date, 1);
    steps += 1;
  }
  assert.equal(date, TODAY);
  assert.equal(steps, 3);
});

test('S4-2.1 isFutureDate is true only after today', () => {
  assert.equal(isFutureDate(shiftDate(TODAY, 1), TODAY), true);
  assert.equal(isFutureDate(TODAY, TODAY), false);
  assert.equal(isFutureDate(shiftDate(TODAY, -1), TODAY), false);
});

test('S4-2.1 formatDateLabel names today, yesterday, and other days', () => {
  assert.equal(formatDateLabel(TODAY, TODAY), 'Today');
  assert.equal(formatDateLabel('2026-11-30', TODAY), 'Yesterday');
  assert.equal(formatDateLabel('2026-11-29', TODAY), 'Sun, Nov 29');
  assert.equal(formatDateLabel('2026-01-05', TODAY), 'Mon, Jan 5');
});

test('S4-2.1 formatDateLabel adds the year for an earlier year', () => {
  assert.equal(formatDateLabel('2025-12-30', TODAY), 'Tue, Dec 30, 2025');
  // Yesterday across a year boundary is still "Yesterday".
  assert.equal(formatDateLabel('2025-12-31', '2026-01-01'), 'Yesterday');
});

test('S4-2.1 isValidDateString accepts real dates only', () => {
  assert.equal(isValidDateString('2026-12-01'), true);
  assert.equal(isValidDateString('2028-02-29'), true);
  assert.equal(isValidDateString('2026-02-29'), false);
  assert.equal(isValidDateString('2026-02-30'), false);
  assert.equal(isValidDateString('2026-13-01'), false);
  assert.equal(isValidDateString('2026-00-10'), false);
  assert.equal(isValidDateString('2026-1-5'), false);
  assert.equal(isValidDateString('2026-12-01T00:00:00Z'), false);
  assert.equal(isValidDateString(''), false);
  assert.equal(isValidDateString(null), false);
  assert.equal(isValidDateString(20261201), false);
});

test('S4-2.1 getMonthStart and shiftMonth find the first day of a month', () => {
  assert.equal(getMonthStart('2026-12-15'), '2026-12-01');
  assert.equal(getMonthStart('2026-12-01'), '2026-12-01');
  assert.equal(shiftMonth('2026-12-15', -1), '2026-11-01');
  assert.equal(shiftMonth('2026-12-01', 1), '2027-01-01');
  assert.equal(shiftMonth('2026-01-31', -1), '2025-12-01');
  // A 31st never overflows into the month after next.
  assert.equal(shiftMonth('2026-01-31', 1), '2026-02-01');
  assert.throws(() => shiftMonth('2026-12-01', 1.5), RangeError);
});

test('S4-2.1 formatMonthLabel names the month and year', () => {
  assert.equal(formatMonthLabel('2026-12-01'), 'December 2026');
  assert.equal(formatMonthLabel('2025-02-14'), 'February 2025');
});

test('S4-2.1 buildMonthGrid lays out a month in Sunday-first weeks', () => {
  // December 2026 starts on a Tuesday and has 31 days.
  const grid = buildMonthGrid('2026-12-15');
  assert.equal(grid.length, 6);
  for (const week of grid) assert.equal(week.length, 7);
  assert.deepEqual(grid[0], [null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
  assert.deepEqual(grid[4], ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null]);
  assert.deepEqual(grid[5], [null, null, null, null, null, null, null]);

  const days = grid.flat().filter((d): d is string => d !== null);
  assert.equal(days.length, 31);
  assert.equal(days[0], '2026-12-01');
  assert.equal(days[30], '2026-12-31');
});

test('S4-2.1 buildMonthGrid handles February in leap and non-leap years', () => {
  // February 2026 starts on a Sunday and fills exactly 4 weeks; 2 empty weeks pad it to 6.
  const feb2026 = buildMonthGrid('2026-02-01');
  assert.equal(feb2026.length, 6);
  assert.equal(feb2026[0][0], '2026-02-01');
  assert.equal(feb2026[3][6], '2026-02-28');
  assert.ok(feb2026.slice(4).flat().every((d) => d === null));

  const feb2028 = buildMonthGrid('2028-02-10');
  assert.equal(feb2028.flat().filter((d) => d !== null).length, 29);
  assert.ok(feb2028.flat().includes('2028-02-29'));
});

test('S4-2.1 buildMonthGrid is always 6 weeks, including a month that needs all 6', () => {
  // August 2026 starts on a Saturday and has 31 days, so it spans 6 weeks.
  const aug2026 = buildMonthGrid('2026-08-01');
  assert.equal(aug2026[0][6], '2026-08-01');
  assert.equal(aug2026[5][1], '2026-08-31');

  let month = '2026-01-01';
  for (let i = 0; i < 24; i += 1) {
    const grid = buildMonthGrid(month);
    assert.equal(grid.length, 6, month);
    for (const week of grid) assert.equal(week.length, 7, month);
    month = shiftMonth(month, 1);
  }
});
