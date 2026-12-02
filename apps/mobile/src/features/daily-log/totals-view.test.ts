import assert from 'node:assert/strict';
import test from 'node:test';

import type { NutritionGoals } from '../nutrition-goals/types';
import { calculateDailyTotals, type LogEntry } from './totals';
import { buildDailyTotalsView, type DailyTotalsRow } from './totals-view';

const GOALS: NutritionGoals = { calories: 2000, protein: 100, carbs: 250, fat: 70 };
const NO_GOALS: NutritionGoals = { calories: null, protein: null, carbs: null, fat: null };

const oatmeal: LogEntry = { serving_quantity: 1, calories: 300, protein: 10, carbohydrate: 54, fat: 5 };
const chicken: LogEntry = { serving_quantity: 2, calories: 250, protein: 30, carbohydrate: 0, fat: 8 };

function row(entries: readonly LogEntry[], goals: NutritionGoals, index: number): DailyTotalsRow {
  return buildDailyTotalsView(entries, goals).rows[index];
}

test('S3-2.3 returns four rows in nutrient order with labels and units', () => {
  const view = buildDailyTotalsView([oatmeal], GOALS);

  assert.equal(view.entryCount, 1);
  assert.deepEqual(
    view.rows.map(({ nutrient, label, unit }) => [nutrient, label, unit]),
    [
      ['calories', 'Calories', 'kcal'],
      ['protein', 'Protein', 'g'],
      ['carbohydrate', 'Carbs', 'g'],
      ['fat', 'Fat', 'g'],
    ],
  );
});

test('S3-2.3 shows consumed totals next to goals, mapping carbs to carbohydrate', () => {
  const view = buildDailyTotalsView([oatmeal, chicken], GOALS);

  assert.deepEqual(
    view.rows.map(({ consumedText, goal, goalText }) => [consumedText, goal, goalText]),
    [
      ['800', 2000, '2000'],
      ['70', 100, '100'],
      ['54', 250, '250'],
      ['21', 70, '70'],
    ],
  );
});

test('S3-2.3 shows "No goal set" when a goal is missing', () => {
  const view = buildDailyTotalsView([oatmeal], { ...NO_GOALS, protein: 100 });
  const calories = view.rows[0];

  assert.equal(calories.consumedText, '300');
  assert.equal(calories.goal, null);
  assert.equal(calories.goalText, 'No goal set');
  assert.equal(calories.remainingText, null);
  assert.equal(calories.progress, null);
  assert.equal(calories.status, 'no-goal');
  assert.equal(view.rows[1].status, 'under');
});

test('S3-2.3 reports under, met, and over goal with clamped progress', () => {
  const under = row([oatmeal], GOALS, 0);
  assert.equal(under.status, 'under');
  assert.equal(under.remainingText, '1700 left');
  assert.equal(under.progress, 0.15);

  const met = row([oatmeal], { ...GOALS, calories: 300 }, 0);
  assert.equal(met.status, 'met');
  assert.equal(met.remainingText, '0 left');
  assert.equal(met.progress, 1);

  const over = row([oatmeal, chicken], { ...GOALS, calories: 650.5 }, 0);
  assert.equal(over.status, 'over');
  assert.equal(over.remainingText, '149.5 over');
  assert.equal(over.progress, 1);
});

test('S3-2.3 handles a goal of 0 without dividing by zero', () => {
  assert.deepEqual(
    [row([chicken], { ...GOALS, carbs: 0 }, 2).status, row([chicken], { ...GOALS, carbs: 0 }, 2).progress],
    ['met', null],
  );
  assert.equal(row([oatmeal], { ...GOALS, carbs: 0 }, 2).status, 'over');
});

test('S3-2.3 words remaining as a bound when some foods are missing data', () => {
  const unknownProtein: LogEntry = { serving_quantity: 1, calories: 100, protein: null, carbohydrate: 20, fat: 1 };

  const under = row([oatmeal, unknownProtein], GOALS, 1);
  assert.equal(under.consumedText, '10+');
  assert.equal(under.status, 'under');
  assert.equal(under.remainingText, 'At most 90 left');
  assert.equal(under.progress, 0.1);

  const over = row([oatmeal, unknownProtein], { ...GOALS, protein: 4 }, 1);
  assert.equal(over.status, 'over');
  assert.equal(over.remainingText, '6+ over');

  const view = buildDailyTotalsView([oatmeal, unknownProtein], GOALS);
  assert.deepEqual(view.flags, [
    { nutrient: 'protein', missingCount: 1, message: '1 food has no protein data' },
  ]);
});

test('S3-2.3 never shows 0 when every logged food is missing data', () => {
  const noFat: LogEntry = { serving_quantity: 1, calories: 100, protein: 2, carbohydrate: 20, fat: null };
  const fat = row([noFat, { ...noFat, fat: undefined }], GOALS, 3);

  assert.equal(fat.consumedText, '—');
  assert.equal(fat.status, 'unknown');
  assert.equal(fat.progress, null);
  assert.equal(fat.remainingText, null);
});

test('S3-2.3 shows goals and zero totals with no entries', () => {
  const view = buildDailyTotalsView([], GOALS);

  assert.equal(view.entryCount, 0);
  assert.deepEqual(view.flags, []);
  for (const r of view.rows) {
    assert.equal(r.consumedText, '0');
    assert.equal(r.status, 'under');
    assert.equal(r.progress, 0);
    assert.equal(r.remainingText, `${r.goal} left`);
  }
});

test('S3-2.3 does not change the entries or goals passed in', () => {
  const entries = [oatmeal, { ...chicken, protein: null }];
  const goals = { ...GOALS };
  const entriesBefore = structuredClone(entries);
  const goalsBefore = structuredClone(goals);

  buildDailyTotalsView(entries, goals);

  assert.deepEqual(entries, entriesBefore);
  assert.deepEqual(goals, goalsBefore);
});

// S3-2 Task 4: totals update when entries are added, edited, or removed.

test('S3-2.3 totals and rows update when an entry is added', () => {
  const before = [oatmeal];
  const after = [...before, chicken];

  assert.equal(calculateDailyTotals(before).calories.amount, 300);
  assert.equal(calculateDailyTotals(after).calories.amount, 800);
  assert.equal(calculateDailyTotals(after).entryCount, 2);
  assert.equal(row(before, GOALS, 1).remainingText, '90 left');
  assert.equal(row(after, GOALS, 1).remainingText, '30 left');
});

test('S3-2.3 adding an entry with missing data flags the total instead of counting it as 0', () => {
  const after = [oatmeal, { serving_quantity: 1, calories: null, protein: 5, carbohydrate: 5, fat: 5 }];
  const view = buildDailyTotalsView(after, GOALS);

  assert.equal(view.rows[0].consumedText, '300+');
  assert.equal(view.flags[0].message, '1 food has no calorie data');
});

test('S3-2.3 totals and rows update when an entry serving quantity is edited', () => {
  const edited = [oatmeal, { ...chicken, serving_quantity: 0.5 }];

  assert.equal(calculateDailyTotals(edited).protein.amount, 25);
  assert.equal(row(edited, GOALS, 1).remainingText, '75 left');
  assert.equal(row(edited, GOALS, 0).consumedText, '425');
});

test('S3-2.3 totals and rows update when an entry nutrition value is edited', () => {
  const withUnknown = [oatmeal, { ...chicken, fat: null }];
  const fixed = withUnknown.map((entry) => (entry.fat === null ? { ...entry, fat: 8 } : entry));

  assert.equal(row(withUnknown, GOALS, 3).consumedText, '5+');
  assert.equal(row(fixed, GOALS, 3).consumedText, '21');
  assert.deepEqual(buildDailyTotalsView(fixed, GOALS).flags, []);
});

test('S3-2.3 totals and rows update when an entry is removed, including the last one', () => {
  const both = [oatmeal, chicken];
  const oneLeft = both.filter((entry) => entry !== chicken);
  const none = oneLeft.filter((entry) => entry !== oatmeal);

  assert.equal(calculateDailyTotals(oneLeft).fat.amount, 5);
  assert.equal(row(oneLeft, GOALS, 3).remainingText, '65 left');

  const empty = buildDailyTotalsView(none, GOALS);
  assert.equal(empty.entryCount, 0);
  assert.deepEqual(
    empty.rows.map((r) => r.consumedText),
    ['0', '0', '0', '0'],
  );
});

test('S3-2.3 removing the only food with missing data clears the flag', () => {
  const unknownFat: LogEntry = { serving_quantity: 1, calories: 50, protein: 1, carbohydrate: 1, fat: null };
  const before = [oatmeal, unknownFat];
  const after = before.filter((entry) => entry !== unknownFat);

  assert.equal(buildDailyTotalsView(before, GOALS).flags.length, 1);
  assert.deepEqual(buildDailyTotalsView(after, GOALS).flags, []);
  assert.equal(row(after, GOALS, 3).consumedText, '5');
});

const unknownProtein: LogEntry = { serving_quantity: 1, calories: 100, protein: null, carbohydrate: 20, fat: 1 };

test('S4-2.3 words a past day as finished: under, at most under, goal met', () => {
  const past = { isPast: true };

  const under = buildDailyTotalsView([oatmeal], GOALS, past).rows[0];
  assert.equal(under.status, 'under');
  assert.equal(under.remainingText, '1700 under');

  const met = buildDailyTotalsView([oatmeal], { ...GOALS, calories: 300 }, past).rows[0];
  assert.equal(met.status, 'met');
  assert.equal(met.remainingText, 'Goal met');

  const bound = buildDailyTotalsView([oatmeal, unknownProtein], GOALS, past).rows[1];
  assert.equal(bound.remainingText, 'At most 90 under');
});

test('S4-2.3 over-goal text is the same on today and past days', () => {
  for (const isPast of [false, true]) {
    const over = buildDailyTotalsView([oatmeal, chicken], { ...GOALS, calories: 650.5 }, { isPast }).rows[0];
    assert.equal(over.remainingText, '149.5 over');

    const partialOver = buildDailyTotalsView([oatmeal, unknownProtein], { ...GOALS, protein: 4 }, { isPast })
      .rows[1];
    assert.equal(partialOver.remainingText, '6+ over');
  }
});

test('S4-2.3 isPast changes only the remaining text', () => {
  for (const entries of [[], [oatmeal], [oatmeal, chicken], [oatmeal, unknownProtein]]) {
    for (const goals of [GOALS, NO_GOALS, { ...GOALS, calories: 300, fat: 0 }]) {
      const today = buildDailyTotalsView(entries, goals);
      const past = buildDailyTotalsView(entries, goals, { isPast: true });
      assert.equal(past.entryCount, today.entryCount);
      assert.deepEqual(past.flags, today.flags);
      assert.deepEqual(
        past.rows.map(({ remainingText: _r, ...rest }) => rest),
        today.rows.map(({ remainingText: _r, ...rest }) => rest),
      );
    }
  }
});

test('S4-2.3 no options and isPast: false both keep today\'s wording', () => {
  const entries = [oatmeal, unknownProtein];
  const goals = { ...GOALS, calories: 400 };
  assert.deepEqual(buildDailyTotalsView(entries, goals, {}), buildDailyTotalsView(entries, goals));
  assert.deepEqual(buildDailyTotalsView(entries, goals, { isPast: false }), buildDailyTotalsView(entries, goals));
  assert.equal(buildDailyTotalsView([oatmeal], { ...GOALS, calories: 300 }).rows[0].remainingText, '0 left');
});

test('S4-2.3 a past day with no goals still shows "No goal set" and no remaining text', () => {
  for (const r of buildDailyTotalsView([oatmeal], NO_GOALS, { isPast: true }).rows) {
    assert.equal(r.goalText, 'No goal set');
    assert.equal(r.remainingText, null);
    assert.equal(r.status, 'no-goal');
  }
});

test('S4-2.3 does not change its inputs on a past day', () => {
  const entries = [oatmeal, { ...chicken, protein: null }];
  const goals = { ...GOALS };
  const options = { isPast: true };
  const before = structuredClone({ entries, goals, options });
  buildDailyTotalsView(entries, goals, options);
  assert.deepEqual({ entries, goals, options }, before);
});
