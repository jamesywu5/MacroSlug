import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { DailyTotalsScreen } from '@/features/daily-log/daily-totals-screen';
import type { DailyLogEntry } from '@/features/daily-log/entries';
import { loadEntriesForDate } from '@/features/daily-log/storage';
import type { NutritionGoals } from '@/features/nutrition-goals/types';

// Until goal saving exists, there are no saved goals to show.
const NO_GOALS: NutritionGoals = { calories: null, protein: null, carbs: null, fat: null };

export default function DailyIntakeRoute() {
  const [entries, setEntries] = useState<DailyLogEntry[]>([]);

  // Reload whenever the screen is shown, so foods logged elsewhere appear.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      loadEntriesForDate()
        .then((today) => {
          if (active) setEntries(today);
        })
        .catch((error: unknown) => console.warn('Could not load today’s log entries', error));
      return () => {
        active = false;
      };
    }, []),
  );

  return <DailyTotalsScreen entries={entries} goals={NO_GOALS} />;
}
