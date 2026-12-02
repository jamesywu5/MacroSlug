import { formatServings, type DailyLogEntry } from './entries';

/** One row of the "Foods logged" list, ready to display. */
export interface LoggedFoodItem {
  id: string;
  name: string;
  /** "1.5 servings". */
  servingsText: string;
  /** "450 kcal", or "— kcal" when calories are unknown. */
  caloriesText: string;
  /** "P 30g · C 0g · F 8g". Unknown values are "—". */
  macrosText: string;
}

const UNKNOWN = '—';

/** Per-serving value × servings eaten, rounded to 0.1, or "—" when unknown. */
function amountText(perServing: number | null, servings: number): string {
  if (perServing === null) return UNKNOWN;
  return String(Math.round(perServing * servings * 10) / 10);
}

/**
 * Turns a day's log entries into list rows, keeping their order (oldest first,
 * as `loadEntriesForDate` returns them). Values are for the servings eaten.
 */
export function buildLoggedFoodItems(entries: readonly DailyLogEntry[]): LoggedFoodItem[] {
  return entries.map((entry) => {
    const servings = entry.serving_quantity;
    const grams = (perServing: number | null) => {
      const text = amountText(perServing, servings);
      return text === UNKNOWN ? UNKNOWN : `${text}g`;
    };
    return {
      id: entry.id,
      name: entry.food_name,
      servingsText: formatServings(servings),
      caloriesText: `${amountText(entry.calories, servings)} kcal`,
      macrosText: `P ${grams(entry.protein)} · C ${grams(entry.carbohydrate)} · F ${grams(entry.fat)}`,
    };
  });
}
