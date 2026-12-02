import assert from 'node:assert/strict';
import test from 'node:test';

import { createDailyLogStorage, type KeyValueStorage } from '../daily-log/storage-core';
import type { FoodItem } from '../../lib/food/types';

import {
  checkPlaylistName,
  createPlaylistItem,
  playlistLoggedMessage,
  playlistTotals,
  sanitizePlaylist,
} from './model';
import { createPlaylistStorage, PlaylistNotFoundError, STORAGE_KEY_PLAYLISTS } from './storage-core';

class MemoryStorage implements KeyValueStorage {
  readonly values = new Map<string, string>();
  setError: Error | undefined;

  async getItem(key: string): Promise<string | null> {
    return this.values.get(key) ?? null;
  }

  async setItem(key: string, value: string): Promise<void> {
    // Yield like real storage does, so overlapping saves can interleave.
    await new Promise((resolve) => setTimeout(resolve, 1));
    if (this.setError) throw this.setError;
    this.values.set(key, value);
  }
}

function food(id: number, name: string, overrides: Partial<FoodItem> = {}): FoodItem {
  return {
    id,
    name,
    diningHall: 'Crown/Merrill',
    meal: 'Lunch',
    calories: 200,
    protein: 10,
    carbs: 20,
    fat: 5,
    allergens: [],
    missing: [],
    scrapedAt: '2026-12-01T08:00:00Z',
    ...overrides,
  };
}

function setup(storage = new MemoryStorage()) {
  let clock = new Date(2026, 11, 1, 12, 0);
  let n = 0;
  const options = {
    now: () => clock,
    makeId: () => `id-${++n}`,
  };
  return {
    storage,
    playlists: createPlaylistStorage(storage, options),
    log: createDailyLogStorage(storage, options),
    tick(minutes: number) {
      clock = new Date(clock.getTime() + minutes * 60_000);
    },
  };
}

// --- model ---

test('playlist names are trimmed, and blank or very long names are rejected', () => {
  assert.deepEqual(checkPlaylistName('  Post-gym   lunch '), { ok: true, name: 'Post-gym lunch' });
  assert.equal(checkPlaylistName('   ').ok, false);
  assert.equal(checkPlaylistName('x'.repeat(41)).ok, false);
  assert.equal(checkPlaylistName('x'.repeat(40)).ok, true);
});

test('a playlist item copies the food name, quantity and per-serving nutrition', () => {
  const item = createPlaylistItem(food(7, ' Black Bean Burger ', { protein: null }), 1.5, 'a');
  assert.deepEqual(item, {
    id: 'a',
    food_name: 'Black Bean Burger',
    serving_quantity: 1.5,
    calories: 200,
    protein: null,
    carbohydrate: 20,
    fat: 5,
    source_food_id: 7,
  });
});

test('invalid serving quantities are rejected', () => {
  for (const q of [0, -1, 0.25, 10.5, Number.NaN]) {
    assert.throws(() => createPlaylistItem(food(1, 'Rice'), q, 'a'), RangeError);
  }
});

test('combined totals multiply by servings and never count unknown values as zero', () => {
  const totals = playlistTotals({
    items: [
      createPlaylistItem(food(1, 'Rice'), 2, 'a'),
      createPlaylistItem(food(2, 'Mystery soup', { calories: null, protein: null }), 1, 'b'),
    ],
  });
  assert.equal(totals.entryCount, 2);
  assert.deepEqual(totals.calories, { amount: 400, missingCount: 1 });
  assert.deepEqual(totals.protein, { amount: 20, missingCount: 1 });
  assert.deepEqual(totals.carbohydrate, { amount: 60, missingCount: 0 });
  assert.deepEqual(totals.fat, { amount: 15, missingCount: 0 });
});

test('an empty playlist totals to zero with nothing missing', () => {
  const totals = playlistTotals({ items: [] });
  assert.deepEqual(totals.calories, { amount: 0, missingCount: 0 });
});

test('damaged items are dropped and a damaged playlist is skipped', () => {
  const good = createPlaylistItem(food(1, 'Rice'), 1, 'a');
  const loaded = sanitizePlaylist({
    id: 'p',
    name: 'Lunch',
    created_at: '2026-12-01T20:00:00Z',
    items: [good, { ...good, id: 'b', serving_quantity: -2 }, 'junk'],
  });
  assert.deepEqual(loaded?.items, [good]);
  assert.equal(sanitizePlaylist({ id: 'p', name: '  ', created_at: 'x', items: [] }), null);
  assert.equal(sanitizePlaylist(null), null);
});

test('the log confirmation names the playlist and item count', () => {
  assert.equal(
    playlistLoggedMessage({ name: 'Lunch', items: [createPlaylistItem(food(1, 'Rice'), 1, 'a')] }),
    "Added 1 item from Lunch to today's log",
  );
});

// --- storage ---

test('create, name and add foods to a playlist, and it survives an app restart', async () => {
  const { storage, playlists } = setup();
  const created = await playlists.createPlaylist('  Post-gym ');
  assert.equal(created.name, 'Post-gym');
  await playlists.addFoodToPlaylist(created.id, food(1, 'Chicken'), 2);
  await playlists.addFoodToPlaylist(created.id, food(2, 'Rice'), 1);

  // A fresh storage object over the same saved data, like reopening the app.
  const reopened = createPlaylistStorage(storage);
  const saved = await reopened.loadPlaylist(created.id);
  assert.deepEqual(
    saved?.items.map((i) => [i.food_name, i.serving_quantity]),
    [
      ['Chicken', 2],
      ['Rice', 1],
    ],
  );
  assert.equal(playlistTotals(saved!).calories.amount, 600);
});

test('playlists are listed newest first', async () => {
  const { playlists, tick } = setup();
  await playlists.createPlaylist('Breakfast');
  tick(5);
  await playlists.createPlaylist('Dinner');
  assert.deepEqual(
    (await playlists.loadPlaylists()).map((p) => p.name),
    ['Dinner', 'Breakfast'],
  );
});

test('a blank name saves nothing', async () => {
  const { storage, playlists } = setup();
  await assert.rejects(playlists.createPlaylist('   '), RangeError);
  assert.equal(storage.values.has(STORAGE_KEY_PLAYLISTS), false);
});

test('rename, change servings, remove an item and delete a playlist', async () => {
  const { playlists } = setup();
  const p = await playlists.createPlaylist('Lunch');
  const withItem = await playlists.addFoodToPlaylist(p.id, food(1, 'Rice'), 1);
  const itemId = withItem.items[0].id;

  assert.equal((await playlists.renamePlaylist(p.id, 'Big lunch')).name, 'Big lunch');
  await assert.rejects(playlists.renamePlaylist(p.id, ''), RangeError);

  const bigger = await playlists.updateItemQuantity(p.id, itemId, 2.5);
  assert.equal(bigger.items[0].serving_quantity, 2.5);
  assert.equal(playlistTotals(bigger).calories.amount, 500);
  await assert.rejects(playlists.updateItemQuantity(p.id, itemId, 11), RangeError);

  assert.deepEqual((await playlists.removeItem(p.id, itemId)).items, []);
  await playlists.deletePlaylist(p.id);
  assert.equal(await playlists.loadPlaylist(p.id), null);
});

test('changing a deleted playlist reports it as not found', async () => {
  const { playlists } = setup();
  await assert.rejects(playlists.addFoodToPlaylist('gone', food(1, 'Rice'), 1), PlaylistNotFoundError);
});

test('quick taps all save, and a failed save is reported without blocking the next one', async () => {
  const { storage, playlists } = setup();
  const p = await playlists.createPlaylist('Snacks');
  await Promise.all([
    playlists.addFoodToPlaylist(p.id, food(1, 'Apple'), 1),
    playlists.addFoodToPlaylist(p.id, food(2, 'Cookie'), 1),
    playlists.addFoodToPlaylist(p.id, food(3, 'Chips'), 1),
  ]);
  assert.equal((await playlists.loadPlaylist(p.id))?.items.length, 3);

  storage.setError = new Error('disk full');
  await assert.rejects(playlists.addFoodToPlaylist(p.id, food(4, 'Pretzel'), 1), /disk full/);
  storage.setError = undefined;
  await playlists.addFoodToPlaylist(p.id, food(5, 'Banana'), 1);
  assert.equal((await playlists.loadPlaylist(p.id))?.items.length, 4);
});

test('damaged saved data loads as an empty list instead of crashing', async () => {
  const { storage, playlists } = setup();
  storage.values.set(STORAGE_KEY_PLAYLISTS, '{not json');
  assert.deepEqual(await playlists.loadPlaylists(), []);
  storage.values.set(STORAGE_KEY_PLAYLISTS, '{"a":1}');
  assert.deepEqual(await playlists.loadPlaylists(), []);
});

// --- whole playlist to the daily log ---

test("adding a playlist to today's log saves one entry per item with its servings", async () => {
  const { playlists, log } = setup();
  const p = await playlists.createPlaylist('Lunch');
  await playlists.addFoodToPlaylist(p.id, food(1, 'Chicken'), 2);
  const full = await playlists.addFoodToPlaylist(p.id, food(2, 'Soup', { fat: null }), 1);

  const entries = await log.addItemsToLog(full.items);
  assert.equal(entries.length, 2);
  const today = await log.loadEntriesForDate();
  assert.deepEqual(
    today.map((e) => [e.food_name, e.serving_quantity, e.consumption_date, e.fat]),
    [
      ['Chicken', 2, '2026-12-01', 5],
      ['Soup', 1, '2026-12-01', null],
    ],
  );
});

test('logging a playlist with a bad quantity saves nothing', async () => {
  const { log } = setup();
  const good = createPlaylistItem(food(1, 'Rice'), 1, 'a');
  await assert.rejects(log.addItemsToLog([good, { ...good, serving_quantity: 0 }]), RangeError);
  assert.deepEqual(await log.loadAllEntries(), []);
});
