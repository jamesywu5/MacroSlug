import type { FoodItem } from '../../lib/food/types';

import {
  createLogEntry,
  isValidServingQuantity,
  prepareLogEntry,
  sanitizeLogEntry,
  toLocalDateString,
  type DailyLogEntry,
  type LoggableItem,
} from './entries';

/** Versioned so a future change to the entry shape can migrate old data. */
export const STORAGE_KEY_DAILY_LOG = 'macroslug.daily-log.v1';

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export type DailyLogStorageOptions = {
  /** Current time. Swappable so tests can pin the date. */
  now?: () => Date;
  /** New entry ids. Swappable so tests get predictable ids. */
  makeId?: () => string;
};

function defaultId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Saves the guest daily log on the device.
 */
export function createDailyLogStorage(
  storage: KeyValueStorage,
  options: DailyLogStorageOptions = {},
) {
  const now = options.now ?? (() => new Date());
  const makeId = options.makeId ?? defaultId;
  // Saves run one at a time, so two quick taps can't both read the old list
  // and overwrite each other's entry.
  let queue: Promise<unknown> = Promise.resolve();

  async function loadAllEntries(): Promise<DailyLogEntry[]> {
    const stored = await storage.getItem(STORAGE_KEY_DAILY_LOG);
    if (stored === null) return [];
    let parsed: unknown;
    try {
      parsed = JSON.parse(stored);
    } catch (error) {
      if (error instanceof SyntaxError) return [];
      throw error;
    }
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizeLogEntry).filter((e): e is DailyLogEntry => e !== null);
  }

  /** Entries for one day (YYYY-MM-DD), oldest first. Defaults to today. */
  async function loadEntriesForDate(
    date: string = toLocalDateString(now()),
  ): Promise<DailyLogEntry[]> {
    // A date change or refocus should include any pending log changes.
    await queue;
    const all = await loadAllEntries();
    return all
      .filter((e) => e.consumption_date === date)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));
  }

  /**
   * Logs a menu item for today and returns the saved entry.
   *
   * @throws RangeError for an invalid quantity; nothing is saved.
   */
  function addFoodToLog(food: FoodItem, quantity: number): Promise<DailyLogEntry> {
    const save = queue.then(async () => {
      const entry = createLogEntry(food, quantity, { now: now(), id: makeId() });
      const existing = await loadAllEntries();
      await storage.setItem(STORAGE_KEY_DAILY_LOG, JSON.stringify([...existing, entry]));
      return entry;
    });
    queue = save.catch(() => undefined);
    return save;
  }

  /**
   * Logs several saved foods for today in one save, e.g. a whole meal
   * playlist (S3-3). Each item keeps its own nutrition snapshot. Returns the
   * saved entries.
   *
   * @throws RangeError if any quantity is invalid; nothing is saved.
   */
  function addItemsToLog(items: readonly LoggableItem[]): Promise<DailyLogEntry[]> {
    const save = queue.then(async () => {
      const at = now();
      const date = toLocalDateString(at);
      const entries = items.map((item) => ({
        ...prepareLogEntry(item, date),
        id: makeId(),
        created_at: at.toISOString(),
      }));
      if (entries.length === 0) return entries;
      const existing = await loadAllEntries();
      await storage.setItem(STORAGE_KEY_DAILY_LOG, JSON.stringify([...existing, ...entries]));
      return entries;
    });
    queue = save.catch(() => undefined);
    return save;
  }

  /** Update only the quantity of one existing entry, serialized with other writes. */
  function updateEntryQuantity(id: string, quantity: number): Promise<DailyLogEntry> {
    const save = queue.then(async () => {
      if (!isValidServingQuantity(quantity)) throw new RangeError('Invalid serving quantity');
      const existing = await loadAllEntries();
      const index = existing.findIndex((entry) => entry.id === id);
      if (index < 0) throw new Error('Log entry not found');
      const updated = { ...existing[index], serving_quantity: quantity };
      const next = [...existing];
      next[index] = updated;
      await storage.setItem(STORAGE_KEY_DAILY_LOG, JSON.stringify(next));
      return updated;
    });
    queue = save.catch(() => undefined);
    return save;
  }

  /** Remove one entry by ID. A repeated removal does not write again. */
  function removeLogEntry(id: string): Promise<void> {
    const removal = queue.then(async () => {
      const existing = await loadAllEntries();
      const remaining = existing.filter((entry) => entry.id !== id);
      if (remaining.length !== existing.length) {
        await storage.setItem(STORAGE_KEY_DAILY_LOG, JSON.stringify(remaining));
      }
    });
    queue = removal.catch(() => undefined);
    return removal;
  }

  return { loadAllEntries, loadEntriesForDate, addFoodToLog, addItemsToLog, updateEntryQuantity, removeLogEntry };
}

export type DailyLog = Omit<ReturnType<typeof createDailyLogStorage>, 'loadAllEntries'>;
