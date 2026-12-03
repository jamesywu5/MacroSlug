import type { KeyValueStorage } from '../daily-log/storage-core';
import type { FoodItem } from '../../lib/food/types';

import {
  assertServingQuantity,
  checkPlaylistName,
  createPlaylistItem,
  sanitizePlaylist,
  type MealPlaylist,
} from './model';

/** Versioned so a future change to the playlist shape can migrate old data. */
export const STORAGE_KEY_PLAYLISTS = 'macroslug.meal-playlists.v1';

export type PlaylistStorageOptions = {
  /** Current time. Swappable so tests can pin it. */
  now?: () => Date;
  /** New ids. Swappable so tests get predictable ids. */
  makeId?: () => string;
};

function defaultId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Thrown when a playlist or item no longer exists, e.g. it was deleted on another screen. */
export class PlaylistNotFoundError extends Error {
  constructor(what: string) {
    super(`${what} not found`);
    this.name = 'PlaylistNotFoundError';
  }
}

/**
 * Saves meal playlists on the device. James's Supabase tables (S3-3.1) need a
 * signed-in user, and the app doesn't have sign-in yet, so playlists live in
 * AsyncStorage for now using the same fields as those tables.
 */
export function createPlaylistStorage(storage: KeyValueStorage, options: PlaylistStorageOptions = {}) {
  const now = options.now ?? (() => new Date());
  const makeId = options.makeId ?? defaultId;
  // Changes run one at a time, so two quick taps can't overwrite each other.
  let queue: Promise<unknown> = Promise.resolve();

  async function readAll(): Promise<MealPlaylist[]> {
    const stored = await storage.getItem(STORAGE_KEY_PLAYLISTS);
    if (stored === null) return [];
    let parsed: unknown;
    try {
      parsed = JSON.parse(stored);
    } catch (error) {
      if (error instanceof SyntaxError) return [];
      throw error;
    }
    if (!Array.isArray(parsed)) return [];
    return parsed.map(sanitizePlaylist).filter((p): p is MealPlaylist => p !== null);
  }

  /** Runs a change against the latest saved list and saves the result. */
  function update<T>(change: (playlists: MealPlaylist[]) => { playlists: MealPlaylist[]; result: T }): Promise<T> {
    const run = queue.then(async () => {
      const { playlists, result } = change(await readAll());
      await storage.setItem(STORAGE_KEY_PLAYLISTS, JSON.stringify(playlists));
      return result;
    });
    queue = run.catch(() => undefined);
    return run;
  }

  function withPlaylist(
    playlists: MealPlaylist[],
    playlistId: string,
    edit: (playlist: MealPlaylist) => MealPlaylist,
  ): { playlists: MealPlaylist[]; result: MealPlaylist } {
    const index = playlists.findIndex((p) => p.id === playlistId);
    if (index === -1) throw new PlaylistNotFoundError('Playlist');
    const updated = edit(playlists[index]);
    const next = [...playlists];
    next[index] = updated;
    return { playlists: next, result: updated };
  }

  function requireName(value: string): string {
    const check = checkPlaylistName(value);
    if (!check.ok) throw new RangeError(check.error);
    return check.name;
  }

  /** All playlists, newest first. */
  async function loadPlaylists(): Promise<MealPlaylist[]> {
    await queue;
    const all = await readAll();
    return all.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  /** One playlist, or `null` if it doesn't exist. */
  async function loadPlaylist(id: string): Promise<MealPlaylist | null> {
    await queue;
    return (await readAll()).find((p) => p.id === id) ?? null;
  }

  /** @throws RangeError for a blank or too-long name; nothing is saved. */
  function createPlaylist(name: string): Promise<MealPlaylist> {
    return update((playlists) => {
      const playlist: MealPlaylist = {
        id: makeId(),
        name: requireName(name),
        created_at: now().toISOString(),
        items: [],
      };
      return { playlists: [...playlists, playlist], result: playlist };
    });
  }

  function renamePlaylist(id: string, name: string): Promise<MealPlaylist> {
    return update((playlists) => withPlaylist(playlists, id, (p) => ({ ...p, name: requireName(name) })));
  }

  function deletePlaylist(id: string): Promise<void> {
    return update((playlists) => ({ playlists: playlists.filter((p) => p.id !== id), result: undefined }));
  }

  /**
   * Adds a menu food to a playlist. Adding the same food again makes a
   * separate item, like the daily log.
   *
   * @throws RangeError for an invalid quantity; nothing is saved.
   */
  function addFoodToPlaylist(playlistId: string, food: FoodItem, quantity: number): Promise<MealPlaylist> {
    return update((playlists) => {
      const item = createPlaylistItem(food, quantity, makeId());
      return withPlaylist(playlists, playlistId, (p) => ({ ...p, items: [...p.items, item] }));
    });
  }

  function updateItemQuantity(playlistId: string, itemId: string, quantity: number): Promise<MealPlaylist> {
    return update((playlists) =>
      withPlaylist(playlists, playlistId, (p) => {
        assertServingQuantity(quantity);
        if (!p.items.some((i) => i.id === itemId)) throw new PlaylistNotFoundError('Item');
        return {
          ...p,
          items: p.items.map((i) => (i.id === itemId ? { ...i, serving_quantity: quantity } : i)),
        };
      }),
    );
  }

  function removeItem(playlistId: string, itemId: string): Promise<MealPlaylist> {
    return update((playlists) =>
      withPlaylist(playlists, playlistId, (p) => ({ ...p, items: p.items.filter((i) => i.id !== itemId) })),
    );
  }

  return {
    loadPlaylists,
    loadPlaylist,
    createPlaylist,
    renamePlaylist,
    deletePlaylist,
    addFoodToPlaylist,
    updateItemQuantity,
    removeItem,
  };
}

export type PlaylistStorage = ReturnType<typeof createPlaylistStorage>;
