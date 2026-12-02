import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { DailyTotalsScreen } from '@/features/daily-log/daily-totals-screen';
import { isFutureDate } from '@/features/daily-log/date-navigation';
import { toLocalDateString, type DailyLogEntry } from '@/features/daily-log/entries';
import { loadEntriesForDate } from '@/features/daily-log/storage';
import type { NutritionGoals } from '@/features/nutrition-goals/types';

// Until goal saving exists, there are no saved goals to show.
const NO_GOALS: NutritionGoals = { calories: null, protein: null, carbs: null, fat: null };

export default function DailyIntakeRoute() {
  const [entries, setEntries] = useState<DailyLogEntry[]>([]);
  // A fresh visit to this screen starts on today.
  const [today, setToday] = useState(() => toLocalDateString(new Date()));
  const [selectedDate, setSelectedDate] = useState(today);

  // Reload whenever the screen is shown, so foods logged elsewhere appear.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      // Refresh "today" in case the app stayed open past midnight.
      const now = toLocalDateString(new Date());
      setToday(now);
      setSelectedDate((current) => (isFutureDate(current, now) ? now : current));

      // TODO(S4-2.2): load entries for `selectedDate` instead of today.
      loadEntriesForDate(now)
        .then((todaysEntries) => {
          if (active) setEntries(todaysEntries);
        })
        .catch((error: unknown) => console.warn('Could not load today’s log entries', error));
      return () => {
        active = false;
      };
    }, []),
  );

  return (
    <DailyTotalsScreen
      entries={entries}
      goals={NO_GOALS}
      date={selectedDate}
      today={today}
      onDateChange={setSelectedDate}
    />
  );
}
