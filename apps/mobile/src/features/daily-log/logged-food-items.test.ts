import assert from 'node:assert/strict';
import test from 'node:test';

import type { DailyLogEntry } from './entries';
import { buildLoggedFoodItems } from './logged-food-items';

function entry(overrides: Partial<DailyLogEntry>): DailyLogEntry {
  return {
    id: 'e1',
    food_name: 'Oatmeal',
    serving_quantity: 1,
    consumption_date: '2026-11-29',
    calories: 300,
    protein: 10,
    carbohydrate: 54,
    fat: 5,
    created_at: '2026-11-29T15:00:00.000Z',
    source_food_id: 1,
    ...overrides,
  };
}

test('S4-2.2 builds one item per entry with name, servings, calories, and macros', () => {
  const [item] = buildLoggedFoodItems([entry({})]);
  assert.deepEqual(item, {
    id: 'e1',
    name: 'Oatmeal',
    servingsText: '1 serving',
    caloriesText: '300 kcal',
    macrosText: 'P 10g · C 54g · F 5g',
  });
});

test('S4-2.2 keeps the entry order', () => {
  const items = buildLoggedFoodItems([
    entry({ id: 'a', food_name: 'Eggs' }),
    entry({ id: 'b', food_name: 'Pasta' }),
    entry({ id: 'c', food_name: 'Salad' }),
  ]);
  assert.deepEqual(
    items.map((i) => [i.id, i.name]),
    [
      ['a', 'Eggs'],
      ['b', 'Pasta'],
      ['c', 'Salad'],
    ],
  );
});

test('S4-2.2 scales values by serving_quantity and rounds to 1 decimal place', () => {
  const [item] = buildLoggedFoodItems([
    entry({ serving_quantity: 1.5, calories: 125, protein: 7.3, carbohydrate: 20, fat: 3.33 }),
  ]);
  assert.equal(item.servingsText, '1.5 servings');
  assert.equal(item.caloriesText, '187.5 kcal');
  // 7.3 × 1.5 = 10.95 → 11, 3.33 × 1.5 = 4.995 → 5
  assert.equal(item.macrosText, 'P 11g · C 30g · F 5g');

  const [double] = buildLoggedFoodItems([entry({ serving_quantity: 2, calories: 250, protein: 30 })]);
  assert.equal(double.servingsText, '2 servings');
  assert.equal(double.caloriesText, '500 kcal');
  assert.equal(double.macrosText, 'P 60g · C 108g · F 10g');
});

test('S4-2.2 shows unknown values as — and a known 0 as 0', () => {
  const [unknown] = buildLoggedFoodItems([
    entry({ calories: null, protein: null, carbohydrate: 0, fat: null }),
  ]);
  assert.equal(unknown.caloriesText, '— kcal');
  assert.equal(unknown.macrosText, 'P — · C 0g · F —');

  const [zero] = buildLoggedFoodItems([
    entry({ calories: 0, protein: 0, carbohydrate: 0, fat: 0, serving_quantity: 3 }),
  ]);
  assert.equal(zero.caloriesText, '0 kcal');
  assert.equal(zero.macrosText, 'P 0g · C 0g · F 0g');
});

test('S4-2.2 returns an empty list for a day with no entries', () => {
  assert.deepEqual(buildLoggedFoodItems([]), []);
});

test('S4-2.2 does not change its input', () => {
  const entries = [entry({ id: 'a', serving_quantity: 2 }), entry({ id: 'b', calories: null })];
  const snapshot = structuredClone(entries);
  buildLoggedFoodItems(entries);
  assert.deepEqual(entries, snapshot);
});
