import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { DateCalendar } from './date-calendar';
import { canGoToNextDay, formatDateLabel, shiftDate } from './date-navigation';

interface DateNavigatorProps {
  /** The selected day, `YYYY-MM-DD`. */
  date: string;
  /** Today's local date, `YYYY-MM-DD`. */
  today: string;
  onChange: (date: string) => void;
}

/**
 * Previous day / date label / next day, plus a "Today" shortcut on earlier
 * days. Tapping the label opens a calendar to jump straight to a day.
 */
export function DateNavigator({ date, today, onChange }: DateNavigatorProps) {
  const theme = useTheme();
  const canGoForward = canGoToNextDay(date, today);
  const label = formatDateLabel(date, today);
  const [calendarOpen, setCalendarOpen] = useState(false);

  return (
    <View style={styles.container}>
      <View style={[styles.bar, { backgroundColor: theme.backgroundElement }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous day"
          onPress={() => onChange(shiftDate(date, -1))}
          style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}>
          <SymbolView
            tintColor={theme.text}
            name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }}
            size={20}
          />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}. Choose a date`}
          accessibilityLiveRegion="polite"
          onPress={() => setCalendarOpen(true)}
          style={({ pressed }) => [styles.labelButton, pressed && styles.pressed]}>
          <SymbolView
            tintColor={theme.textSecondary}
            name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }}
            size={16}
          />
          <ThemedText type="smallBold">{label}</ThemedText>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next day"
          accessibilityState={{ disabled: !canGoForward }}
          disabled={!canGoForward}
          onPress={() => onChange(shiftDate(date, 1))}
          style={({ pressed }) => [
            styles.arrow,
            pressed && styles.pressed,
            !canGoForward && styles.disabled,
          ]}>
          <SymbolView
            tintColor={theme.text}
            name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
            size={20}
          />
        </Pressable>
      </View>

      {canGoForward && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go to today"
          onPress={() => onChange(today)}
          style={({ pressed }) => [
            styles.todayButton,
            { backgroundColor: theme.backgroundSelected },
            pressed && styles.pressed,
          ]}>
          <ThemedText type="smallBold">Today</ThemedText>
        </Pressable>
      )}

      <DateCalendar
        visible={calendarOpen}
        date={date}
        today={today}
        onSelect={onChange}
        onClose={() => setCalendarOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  bar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.one,
  },
  arrow: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelButton: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  todayButton: {
    height: 44,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.3,
  },
});
