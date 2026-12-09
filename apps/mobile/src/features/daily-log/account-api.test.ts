import assert from 'node:assert/strict';
import test from 'node:test';

import { createAccountDailyLog } from './account-api';
import { toLocalDateString } from './entries';

const item = {
  food_name: 'Rice',
  consumption_date: '2026-11-18',
  serving_quantity: 1.5,
  calories: 100,
  protein: 0,
  carbohydrate: null,
  fat: null,
  source_food_id: null,
};
const row = { ...item, id: 7, created_at: '2026-11-18T12:00:00Z' };
const base = 'http://localhost:3000/api/log-entries';

test('account log requests use the signed-in token and preserve the log UI entry shape', async () => {
  const responses = [
    Response.json({ entries: [row] }),
    Response.json({ entry: row }, { status: 201 }),
    Response.json({ entry: { ...row, serving_quantity: 2 } }),
    new Response(null, { status: 204 }),
  ];
  const requests: Request[] = [];
  let tokenNumber = 0;
  const log = createAccountDailyLog('http://localhost:3000/', async () => `session-${++tokenNumber}`, async (url, init) => {
    requests.push(new Request(url, init));
    const response = responses.shift();
    assert.ok(response);
    return response;
  });

  assert.deepEqual(await log.loadEntriesForDate(item.consumption_date), [{ ...row, id: '7' }]);
  await log.addFoodToLog({
    id: 1,
    name: 'Rice',
    calories: 100,
    protein: 0,
    carbs: null,
    fat: null,
    allergens: [],
    diningHall: null,
    meal: 'Lunch',
    missing: ['carbs', 'fat'],
    scrapedAt: '',
  }, 1.5);
  assert.equal((await log.updateEntryQuantity('7', 2)).serving_quantity, 2);
  await log.removeLogEntry('7');
  assert.deepEqual(requests.map(({ method, url }) => [method, url]), [
    ['GET', `${base}?date=2026-11-18`],
    ['POST', base],
    ['PATCH', `${base}/7`],
    ['DELETE', `${base}/7`],
  ]);
  assert.deepEqual(requests.map((req) => req.headers.get('Authorization')),
    ['Bearer session-1', 'Bearer session-2', 'Bearer session-3', 'Bearer session-4']);
  assert.equal((await requests[1].json()).consumption_date, toLocalDateString(new Date()));
  assert.deepEqual(await requests[2].json(), { serving_quantity: 2 });
});

test('account log sends the playlist as one request and surfaces a failed save', async () => {
  let calls = 0;
  const log = createAccountDailyLog('http://localhost:3000', async () => 'session', async (url, init) => {
    calls++;
    assert.equal(url, `${base}/batch`);
    const { entries } = await new Request(url, init).json();
    assert.deepEqual(entries.map((entry: { food_name: string }) => entry.food_name), ['Rice', 'Beans']);
    assert.equal(entries[0].consumption_date, entries[1].consumption_date);
    return Response.json({ error: 'Unable to save log entries' }, { status: 503 });
  });
  await assert.rejects(log.addItemsToLog([item, { ...item, serving_quantity: 0 }]), RangeError);
  assert.equal(calls, 0);
  await assert.rejects(log.addItemsToLog([item, { ...item, food_name: 'Beans' }]), /503/);
  assert.equal(calls, 1);
});
