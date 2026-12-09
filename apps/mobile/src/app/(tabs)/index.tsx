import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import HomeScreen from '@/components/home/home-screen';
import { getGreetingName, watchAuthSession } from '@/features/auth/auth-actions';
import { getWebSupabase } from '@/features/auth/supabase-web';
import { useDailyLog } from '@/features/daily-log/daily-log-provider';
import type { DailyLog } from '@/features/daily-log/storage-core';
import { buildDailyTotalsView, type DailyTotalsView } from '@/features/daily-log/totals-view';
import { loadNutritionGoals } from '@/features/nutrition-goals/storage';

const NO_GOALS = { calories: null, protein: null, carbs: null, fat: null };

export default function Home() {
  const { log } = useDailyLog();
  const [name, setName] = useState(() => getGreetingName());
  const [summary, setSummary] = useState<{ log: DailyLog; macros: DailyTotalsView } | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    try {
      return watchAuthSession(
        getWebSupabase().auth,
        (session) => setName(getGreetingName(session?.user.user_metadata)),
        () => setName(getGreetingName()),
      );
    } catch {
      // The default greeting also works when web sign-in is unconfigured.
    }
  }, []);

  // Reload whenever Home is shown, so food logged on other screens and goal
  // changes in Settings show up right away.
  useFocusEffect(
    useCallback(() => {
      if (!log) return;
      let active = true;
      Promise.all([
        log.loadEntriesForDate(),
        loadNutritionGoals().then((stored) => stored.goals).catch(() => NO_GOALS),
      ])
        .then(([entries, goals]) => {
          if (active) setSummary({ log, macros: buildDailyTotalsView(entries, goals) });
        })
        .catch((error: unknown) => {
          console.warn("Could not load today's totals", error);
          if (active) setSummary(null);
        });
      return () => {
        active = false;
      };
    }, [log]),
  );

  return (
    <HomeScreen
      name={name}
      macros={summary && summary.log === log ? summary.macros : null}
      onOpenSettings={() => router.push('/settings')}
      onOpenDailyIntake={() => router.push('/daily-intake')}
      onOpenMenu={() => router.navigate('/menu')}
      onOpenDiningHall={(hall) => router.navigate({ pathname: '/menu', params: { hall } })}
    />
  );
}
