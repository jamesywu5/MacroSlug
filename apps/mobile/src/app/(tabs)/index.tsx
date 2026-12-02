import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import HomeScreen from '@/components/home/home-screen';
import { loadEntriesForDate } from '@/features/daily-log/storage';
import { buildDailyTotalsView, type DailyTotalsView } from '@/features/daily-log/totals-view';
import { loadNutritionGoals } from '@/features/nutrition-goals/storage';

const NO_GOALS = { calories: null, protein: null, carbs: null, fat: null };

export default function Home() {
  const [macros, setMacros] = useState<DailyTotalsView | null>(null);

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
      name="Slug"
      macros={macros}
      onOpenSettings={() => router.push('/settings')}
      onOpenDailyIntake={() => router.push('/daily-intake')}
      onOpenMenu={() => router.navigate('/menu')}
      onOpenDiningHall={(hall) => router.navigate({ pathname: '/menu', params: { hall } })}
    />
  );
}
