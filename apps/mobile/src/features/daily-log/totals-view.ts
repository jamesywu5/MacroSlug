import type { NutritionGoalKey, NutritionGoals } from '../nutrition-goals/types';
import { flagMissingValues, formatTotal, type MissingFlag } from './missing-flags';
import { calculateDailyTotals, NUTRIENTS, type LogEntry, type Nutrient } from './totals';

/**
 * - `no-goal`: no goal is set for this nutrient
 * - `unknown`: every logged food is missing data, so the total is not known
 * - `under` / `met` / `over`: consumed compared with the goal
 */
export type GoalStatus = 'no-goal' | 'unknown' | 'under' | 'met' | 'over';

export interface DailyTotalsRow {
  nutrient: Nutrient;
  label: string;
  unit: string;
  /** From `formatTotal`: "40", "40+" (some foods missing data), or "—" (all missing). */
  consumedText: string;
  goal: number | null;
  goalText: string;
  /**
   * For example "500 left", "At most 20 left", "12+ over". On a past day, "500 under",
   * "At most 20 under", or "Goal met". `null` when it cannot be worked out.
   */
  remainingText: string | null;
  /** Consumed ÷ goal, clamped to 0–1, for a progress bar. `null` when there is nothing to draw. */
  progress: number | null;
  status: GoalStatus;
}

export interface DailyTotalsView {
  entryCount: number;
  /** One row per nutrient, in the order calories, protein, carbohydrate, fat. */
  rows: DailyTotalsRow[];
  flags: MissingFlag[];
}

const ROW_META: Record<Nutrient, { label: string; unit: string; goalKey: NutritionGoalKey }> = {
  calories: { label: 'Calories', unit: 'kcal', goalKey: 'calories' },
  protein: { label: 'Protein', unit: 'g', goalKey: 'protein' },
  carbohydrate: { label: 'Carbs', unit: 'g', goalKey: 'carbs' },
  fat: { label: 'Fat', unit: 'g', goalKey: 'fat' },
};

export interface DailyTotalsViewOptions {
  /** The day is over, so remaining amounts read as "under" instead of "left". Defaults to `false`. */
  isPast?: boolean;
}

function roundToTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Builds what the Daily Intake screen shows: each nutrient's consumed total next to the
 * user's goal. Unknown nutrition values are never treated as 0, so when some foods are
 * missing data the consumed amount is a lower bound and the remaining text says so.
 * Pass `{ isPast: true }` for an earlier day so the text describes a finished day.
 *
 * @throws RangeError if an entry's `serving_quantity` is not a finite number above 0.
 */
export function buildDailyTotalsView(
  entries: readonly LogEntry[],
  goals: NutritionGoals,
  { isPast = false }: DailyTotalsViewOptions = {},
): DailyTotalsView {
  const totals = calculateDailyTotals(entries);

  const rows = NUTRIENTS.map((nutrient): DailyTotalsRow => {
    const { label, unit, goalKey } = ROW_META[nutrient];
    const { amount, missingCount } = totals[nutrient];
    const goal = goals[goalKey];
    const base = { nutrient, label, unit, consumedText: formatTotal(totals, nutrient), goal };

    if (goal === null) {
      return { ...base, goalText: 'No goal set', remainingText: null, progress: null, status: 'no-goal' };
    }

    const goalText = String(goal);
    const allMissing = missingCount > 0 && missingCount >= totals.entryCount;
    if (allMissing) {
      return { ...base, goalText, remainingText: null, progress: null, status: 'unknown' };
    }

    // With some foods missing data, `amount` is only "at least this much".
    const partial = missingCount > 0;
    const difference = roundToTenth(Math.abs(goal - amount));
    const status: GoalStatus = amount < goal ? 'under' : amount === goal ? 'met' : 'over';
    let remainingText: string;
    const short = isPast ? 'under' : 'left';
    if (status === 'under') {
      remainingText = partial ? `At most ${difference} ${short}` : `${difference} ${short}`;
    } else if (partial) {
      remainingText = `${difference}+ over`;
    } else if (status === 'met') {
      remainingText = isPast ? 'Goal met' : '0 left';
    } else {
      remainingText = `${difference} over`;
    }
    const progress = goal > 0 ? Math.min(1, Math.max(0, amount / goal)) : null;

    return { ...base, goalText, remainingText, progress, status };
  });

  return { entryCount: totals.entryCount, rows, flags: flagMissingValues(totals).flags };
}
