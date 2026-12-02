import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import HomeScreen from '@/components/home/home-screen';
import { getGreetingName, watchAuthSession } from '@/features/auth/auth-actions';
import { getWebSupabase } from '@/features/auth/supabase-web';
import { loadEntriesForDate } from '@/features/daily-log/storage';
import { buildDailyTotalsView, type DailyTotalsView } from '@/features/daily-log/totals-view';
import { loadNutritionGoals } from '@/features/nutrition-goals/storage';

const NO_GOALS = { calories: null, protein: null, carbs: null, fat: null };

export default function Home() {
  const [name, setName] = useState(() => getGreetingName());
  const [macros, setMacros] = useState<DailyTotalsView | null>(null);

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
      let active = true;
      Promise.all([
        loadEntriesForDate(),
        loadNutritionGoals().then((stored) => stored.goals).catch(() => NO_GOALS),
      ])
        .then(([entries, goals]) => {
          if (active) setMacros(buildDailyTotalsView(entries, goals));
        })
        .catch((error: unknown) => {
          console.warn("Could not load today's totals", error);
          if (active) setMacros(buildDailyTotalsView([], NO_GOALS));
        });
      return () => {
        active = false;
      };
    }, []),
  );

  return (
    <HomeScreen
      name={name}
      macros={macros}
      onOpenSettings={() => router.push('/settings')}
      onOpenDailyIntake={() => router.push('/daily-intake')}
      onOpenMenu={() => router.navigate('/menu')}
      onOpenDiningHall={(hall) => router.navigate({ pathname: '/menu', params: { hall } })}
    />
  );
}
