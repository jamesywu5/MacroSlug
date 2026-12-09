import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useMemo } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { NutritionGoals } from '../nutrition-goals/types';
import { formatDateLabel } from './date-navigation';
import { DateNavigator } from './date-navigator';
import type { DailyLogEntry } from './entries';
import { buildLoggedFoodItems } from './logged-food-items';
import { LoggedFoodList } from './logged-food-list';
import { buildDailyTotalsView, type DailyTotalsRow } from './totals-view';

/** Whether the selected day's entries are loading, failed to load, or ready. */
export type DailyLogLoadStatus = 'loading' | 'error' | 'ready';

interface DailyTotalsScreenProps {
  /** The selected day's logged foods, oldest first. */
  entries: readonly DailyLogEntry[];
  status: DailyLogLoadStatus;
  /** Reloads the selected day after a failed load. */
  onRetry: () => void;
  /** The user's current daily goals. `null` means no goal is set for that nutrient. */
  goals: NutritionGoals;
  /** Goals could not be loaded, so every card shows "No goal set". */
  goalsError: boolean;
  /** The selected day, `YYYY-MM-DD`. */
  date: string;
  /** Today's local date, `YYYY-MM-DD`. */
  today: string;
  onDateChange: (date: string) => void;
  onSaveQuantity: (id: string, quantity: number) => Promise<void>;
  onRemoveEntry: (id: string) => Promise<void>;
}

/** "today", "yesterday", or "on Mon, Nov 30", for sentences like "No foods logged today". */
function dayPhrase(date: string, today: string): string {
  const label = formatDateLabel(date, today);
  return label === 'Today' || label === 'Yesterday' ? label.toLowerCase() : `on ${label}`;
}

/** "Today's totals", "Yesterday's totals", or "Totals for Sun, Nov 29". */
function totalsHeading(date: string, today: string): string {
  const label = formatDateLabel(date, today);
  return label === 'Today' || label === 'Yesterday' ? `${label}'s totals` : `Totals for ${label}`;
}

export function DailyTotalsScreen({
  entries,
  status,
  onRetry,
  goals,
  goalsError,
  date,
  today,
  onDateChange,
  onSaveQuantity,
  onRemoveEntry,
}: DailyTotalsScreenProps) {
  const theme = useTheme();
  const isPast = date !== today;
  const view = useMemo(
    () => buildDailyTotalsView(entries, goals, { isPast }),
    [entries, goals, isPast],
  );
  const foods = useMemo(() => buildLoggedFoodItems(entries), [entries]);
  const day = dayPhrase(date, today);
  const hasAnyGoal = Object.values(goals).some((goal) => goal !== null);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  return (
    <ThemedView style={styles.screen}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.content}>
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to home"
              onPress={handleBack}
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
              <SymbolView
                tintColor={theme.text}
                name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }}
                size={20}
              />
            </Pressable>
            <ThemedText type="smallBold" style={styles.headerTitle}>
              Home
            </ThemedText>
            <View style={styles.headerSpacer} />
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            <ThemedText type="subtitle" style={styles.title}>
              Daily intake
            </ThemedText>
            <DateNavigator date={date} today={today} onChange={onDateChange} />
            {status === 'loading' && (
              <View style={styles.status} accessibilityLiveRegion="polite">
                <ActivityIndicator color={theme.text} accessibilityLabel="Loading this day's log" />
              </View>
            )}

            {status === 'error' && (
              <View
                style={[styles.status, styles.error, { backgroundColor: theme.backgroundElement }]}
                accessibilityLiveRegion="polite">
                <ThemedText themeColor="error">Could not load this day&apos;s log.</ThemedText>
                <Pressable
                  accessibilityRole="button"
                  onPress={onRetry}
                  style={({ pressed }) => [
                    styles.retryButton,
                    { backgroundColor: theme.backgroundSelected },
                    pressed && styles.pressed,
                  ]}>
                  <ThemedText type="smallBold">Try again</ThemedText>
                </Pressable>
              </View>
            )}

            {status === 'ready' && (
              <>
                <ThemedText themeColor="textSecondary">
                  {view.entryCount === 0
                    ? `No foods logged ${day}`
                    : `${view.entryCount} ${view.entryCount === 1 ? 'food' : 'foods'} logged ${day}`}
                </ThemedText>

                <View style={styles.totalsHeader}>
                  <ThemedText type="smallBold" accessibilityRole="header">
                    {totalsHeading(date, today)}
                  </ThemedText>
                  {isPast && hasAnyGoal && (
                    <ThemedText type="small" themeColor="textSecondary">
                      Compared with your current goals
                    </ThemedText>
                  )}
                  {goalsError && (
                    <ThemedText type="small" themeColor="error" accessibilityLiveRegion="polite">
                      Could not load your goals.
                    </ThemedText>
                  )}
                </View>

                <View style={styles.cards}>
                  {view.rows.map((row) => (
                    <TotalCard key={row.nutrient} row={row} day={day} />
                  ))}
                </View>

                {view.flags.length > 0 && (
                  <View
                    style={[styles.flags, { backgroundColor: theme.backgroundElement }]}
                    accessibilityRole="summary">
                    <ThemedText type="smallBold">Some totals are incomplete</ThemedText>
                    {view.flags.map((flag) => (
                      <ThemedText key={flag.nutrient} type="small" themeColor="textSecondary">
                        {flag.message}
                      </ThemedText>
                    ))}
                  </View>
                )}

                {foods.length > 0 && (
                  <View style={styles.foods}>
                    <ThemedText type="smallBold" accessibilityRole="header">
                      Foods logged
                    </ThemedText>
                    <LoggedFoodList
                      items={foods}
                      entries={entries}
                      onSaveQuantity={onSaveQuantity}
                      onRemoveEntry={onRemoveEntry}
                    />
                  </View>
                )}
              </>
            )}
          </ScrollView>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

/** `day` is "today", "yesterday", or "on Sun, Nov 29", for the accessibility label. */
function TotalCard({ row, day }: { row: DailyTotalsRow; day: string }) {
  const theme = useTheme();
  const consumed = row.consumedText === '—' ? '—' : `${row.consumedText} ${row.unit}`;
  const goal = row.goal === null ? row.goalText : `${row.goalText} ${row.unit}`;
  const barColor = row.status === 'over' ? theme.error : theme.text;

  return (
    <View
      style={[styles.card, { backgroundColor: theme.backgroundElement }]}
      accessible
      accessibilityLabel={`${row.label} ${day}: ${consumed} of ${goal}${
        row.remainingText ? `, ${row.remainingText}` : ''
      }`}>
      <View style={styles.cardHeader}>
        <ThemedText type="smallBold">{row.label}</ThemedText>
        {row.remainingText !== null && (
          <ThemedText
            type="small"
            themeColor={row.status === 'over' ? 'error' : 'textSecondary'}>
            {row.remainingText}
          </ThemedText>
        )}
      </View>
      <View style={styles.amounts}>
        <ThemedText style={styles.consumed}>{consumed}</ThemedText>
        <ThemedText themeColor="textSecondary">/ {goal}</ThemedText>
      </View>
      {row.progress !== null && (
        <View style={[styles.track, { backgroundColor: theme.backgroundSelected }]}>
          <View
            style={[styles.fill, { width: `${row.progress * 100}%`, backgroundColor: barColor }]}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    alignItems: 'center',
  },
  content: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  header: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.three,
  },
  backButton: {
    width: 44,
    height: 44,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
  },
  headerSpacer: {
    width: 44,
  },
  body: {
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.five,
  },
  title: {
    fontSize: 30,
    lineHeight: 36,
    marginBottom: Spacing.one,
  },
  totalsHeader: {
    gap: Spacing.half,
    marginTop: Spacing.four,
  },
  cards: {
    gap: Spacing.three,
    marginTop: Spacing.two,
  },
  card: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  amounts: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.two,
  },
  consumed: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: 600,
  },
  track: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 4,
  },
  flags: {
    gap: Spacing.one,
    marginTop: Spacing.three,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  status: {
    alignItems: 'center',
    gap: Spacing.three,
    marginTop: Spacing.four,
    padding: Spacing.three,
  },
  error: {
    borderRadius: Spacing.three,
  },
  retryButton: {
    minHeight: 44,
    paddingHorizontal: Spacing.four,
    borderRadius: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  foods: {
    gap: Spacing.two,
    marginTop: Spacing.four,
  },
  pressed: {
    opacity: 0.7,
  },
});
