import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useDailyLog } from '@/features/daily-log/daily-log-provider';
import { DailyTotalsScreen, type DailyLogLoadStatus } from '@/features/daily-log/daily-totals-screen';
import { isFutureDate } from '@/features/daily-log/date-navigation';
import { toLocalDateString, type DailyLogEntry } from '@/features/daily-log/entries';
import { loadNutritionGoals } from '@/features/nutrition-goals/storage';
import type { NutritionGoals } from '@/features/nutrition-goals/types';

// Shown until saved goals load, and if they fail to load.
const NO_GOALS: NutritionGoals = { calories: null, protein: null, carbs: null, fat: null };

export default function DailyIntakeRoute() {
  const access = useDailyLog();
  // A change of account discards the previous log and any open entry controls.
  return <DailyIntake key={access.scope} {...access} />;
}

function DailyIntake({ scope, log, retrySession }: ReturnType<typeof useDailyLog>) {
  const [entries, setEntries] = useState<DailyLogEntry[]>([]);
  const [status, setStatus] = useState<DailyLogLoadStatus>('loading');
  // A fresh visit to this screen starts on today.
  const [today, setToday] = useState(() => toLocalDateString(new Date()));
  // "Try again" requests the same date again.
  const [selection, setSelection] = useState({ date: today });
  // The current goals apply to every day; past goals are not stored.
  const [goals, setGoals] = useState<NutritionGoals>(NO_GOALS);
  const [goalsError, setGoalsError] = useState(false);

  // Reload goals whenever the screen is shown, so changes made in Settings
  // appear on return. Changing the selected day does not reload them.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      loadNutritionGoals()
        .then((stored) => {
          if (!active) return;
          setGoals(stored.goals);
          setGoalsError(false);
        })
        .catch((error: unknown) => {
          if (!active) return;
          console.warn('Could not load nutrition goals', error);
          setGoals(NO_GOALS);
          setGoalsError(true);
        });
      return () => {
        active = false;
      };
    }, []),
  );

  // Loads the selected day whenever the screen is shown or the day changes, so
  // foods logged elsewhere appear. The cleanup marks a load as stale when the
  // user moves to another day (or leaves) before it finishes, so a slow
  // response never shows one day's foods under another day's label.
  useFocusEffect(
    useCallback(() => {
      if (!log) {
        setStatus(scope === 'error' ? 'error' : 'loading');
        return;
      }
      // Refresh "today" in case the app stayed open past midnight.
      const now = toLocalDateString(new Date());
      setToday(now);
      if (isFutureDate(selection.date, now)) {
        setSelection({ date: now });
        return;
      }

      let active = true;
      setStatus('loading');
      log.loadEntriesForDate(selection.date)
        .then((dayEntries) => {
          if (!active) return;
          setEntries(dayEntries);
          setStatus('ready');
        })
        .catch((error: unknown) => {
          if (!active) return;
          console.warn(`Could not load log entries for ${selection.date}`, error);
          setStatus('error');
        });
      return () => {
        active = false;
      };
    }, [log, scope, selection]),
  );

  const retry = useCallback(() => {
    retrySession();
    setSelection(({ date }) => ({ date }));
  }, [retrySession]);

  const saveQuantity = useCallback(async (id: string, quantity: number) => {
    if (!log) throw new Error('Daily log is unavailable.');
    const updated = await log.updateEntryQuantity(id, quantity);
    setEntries((current) => current.map((entry) => entry.id === id ? updated : entry));
  }, [log]);

  const removeEntry = useCallback(async (id: string) => {
    if (!log) throw new Error('Daily log is unavailable.');
    await log.removeLogEntry(id);
    setEntries((current) => current.filter((entry) => entry.id !== id));
  }, [log]);

  return (
    <DailyTotalsScreen
      entries={entries}
      status={status}
      onRetry={retry}
      goals={goals}
      goalsError={goalsError}
      date={selection.date}
      today={today}
      onDateChange={(date) => setSelection({ date })}
      onSaveQuantity={saveQuantity}
      onRemoveEntry={removeEntry}
    />
  );
}
