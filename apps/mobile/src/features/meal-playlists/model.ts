import { isValidServingQuantity, MAX_SERVINGS, MIN_SERVINGS, SERVING_STEP } from '../daily-log/entries';
import { calculateDailyTotals, type DailyTotals } from '../daily-log/totals';
import type { FoodItem } from '../../lib/food/types';

/**
 * One food saved in a playlist. The fields match a row of
 * `public.meal_playlist_items` (S3-3.1), so playlists can move to Supabase
 * once the app has sign-in. Nutrition is a per-serving snapshot, so a saved
 * meal keeps working after the menu changes.
 */
export interface MealPlaylistItem {
  id: string;
  food_name: string;
  /** Servings, a whole or half serving from 0.5 to 10, like the daily log. */
  serving_quantity: number;
  calories: number | null;
  protein: number | null;
  carbohydrate: number | null;
  fat: number | null;
  /** Menu row this came from, if any. Not in the database table; only used on the device. */
  source_food_id: number | null;
}

/** A named, reusable food combination. Matches `public.meal_playlists` plus its items. */
export interface MealPlaylist {
  id: string;
  name: string;
  created_at: string;
  items: MealPlaylistItem[];
}

export const MAX_PLAYLIST_NAME_LENGTH = 40;

export type NameCheck = { ok: true; name: string } | { ok: false; error: string };

/** Trims and checks a playlist name. Blank names are rejected, like the database does. */
export function checkPlaylistName(value: string): NameCheck {
  const name = value.trim().replace(/\s+/g, ' ');
  if (!name) return { ok: false, error: 'Give your playlist a name.' };
  if (name.length > MAX_PLAYLIST_NAME_LENGTH) {
    return { ok: false, error: `Keep the name under ${MAX_PLAYLIST_NAME_LENGTH + 1} characters.` };
  }
  return { ok: true, name };
}

/** @throws RangeError if the quantity is not a half or whole serving from 0.5 to 10. */
export function assertServingQuantity(quantity: number) {
  if (!isValidServingQuantity(quantity)) {
    throw new RangeError(
      `serving_quantity must be a multiple of ${SERVING_STEP} from ${MIN_SERVINGS} to ${MAX_SERVINGS}, got ${String(quantity)}`,
    );
  }
}

/**
 * Builds a playlist item from a menu food.
 *
 * @throws RangeError if the quantity is not a half or whole serving from 0.5 to 10.
 */
export function createPlaylistItem(food: FoodItem, quantity: number, id: string): MealPlaylistItem {
  assertServingQuantity(quantity);
  return {
    id,
    food_name: food.name.trim() || 'Unnamed item',
    serving_quantity: quantity,
    calories: food.calories,
    protein: food.protein,
    carbohydrate: food.carbs,
    fat: food.fat,
    source_food_id: food.id,
  };
}

/** Combined nutrition for a playlist. Unknown values are flagged, never counted as 0. */
export function playlistTotals(playlist: Pick<MealPlaylist, 'items'>): DailyTotals {
  return calculateDailyTotals(playlist.items);
}

/** "3 items", "1 item". */
export function formatItemCount(count: number): string {
  return `${count} ${count === 1 ? 'item' : 'items'}`;
}

/** Confirmation after adding a whole playlist to the log. */
export function playlistLoggedMessage(playlist: Pick<MealPlaylist, 'name' | 'items'>): string {
  return `Added ${formatItemCount(playlist.items.length)} from ${playlist.name} to today's log`;
}

function isNutrient(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value) && value >= 0);
}

/** Checks an item loaded from storage. Returns `null` if it is damaged. */
export function sanitizePlaylistItem(value: unknown): MealPlaylistItem | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  if (
    typeof v.id !== 'string' ||
    typeof v.food_name !== 'string' ||
    !v.food_name.trim() ||
    !isValidServingQuantity(v.serving_quantity) ||
    !isNutrient(v.calories ?? null) ||
    !isNutrient(v.protein ?? null) ||
    !isNutrient(v.carbohydrate ?? null) ||
    !isNutrient(v.fat ?? null)
  ) {
    return null;
  }
  return {
    id: v.id,
    food_name: v.food_name,
    serving_quantity: v.serving_quantity,
    calories: (v.calories as number | null) ?? null,
    protein: (v.protein as number | null) ?? null,
    carbohydrate: (v.carbohydrate as number | null) ?? null,
    fat: (v.fat as number | null) ?? null,
    source_food_id: typeof v.source_food_id === 'number' ? v.source_food_id : null,
  };
}

/**
 * Checks a playlist loaded from storage. A damaged playlist returns `null`;
 * damaged items are dropped so the rest of the playlist still loads.
 */
export function sanitizePlaylist(value: unknown): MealPlaylist | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  if (typeof v.id !== 'string' || typeof v.name !== 'string' || typeof v.created_at !== 'string') {
    return null;
  }
  const name = checkPlaylistName(v.name);
  if (!name.ok) return null;
  const items = Array.isArray(v.items)
    ? v.items.map(sanitizePlaylistItem).filter((i): i is MealPlaylistItem => i !== null)
    : [];
  return { id: v.id, name: name.name, created_at: v.created_at, items };
}
