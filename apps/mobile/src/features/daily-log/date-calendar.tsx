import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import {
  buildMonthGrid,
  formatDateLabel,
  formatMonthLabel,
  getMonthStart,
  isFutureDate,
  shiftMonth,
} from './date-navigation';

const WEEKDAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

interface DateCalendarProps {
  visible: boolean;
  /** The selected day, `YYYY-MM-DD`. */
  date: string;
  /** Today's local date, `YYYY-MM-DD`. Days after it can't be picked. */
  today: string;
  onSelect: (date: string) => void;
  onClose: () => void;
}

/** A month calendar in a modal for jumping straight to a past day. */
export function DateCalendar({ visible, date, today, onSelect, onClose }: DateCalendarProps) {
  const theme = useTheme();
  const [month, setMonth] = useState(() => getMonthStart(date));

  // Each time the calendar opens, show the selected day's month.
  useEffect(() => {
    if (visible) setMonth(getMonthStart(date));
  }, [visible, date]);

  const canGoToNextMonth = month < getMonthStart(today);
  const weeks = buildMonthGrid(month);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityLabel="Close calendar"
        accessibilityRole="button">
        {/* Taps inside the card should not close the calendar. */}
        <Pressable
          style={[styles.card, { backgroundColor: theme.background }]}
          onPress={() => undefined}
          accessible={false}>
          <View style={styles.header}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous month"
              onPress={() => setMonth(shiftMonth(month, -1))}
              style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}>
              <SymbolView
                tintColor={theme.text}
                name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }}
                size={20}
              />
            </Pressable>
            <ThemedText type="smallBold" style={styles.monthLabel} accessibilityRole="header">
              {formatMonthLabel(month)}
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next month"
              accessibilityState={{ disabled: !canGoToNextMonth }}
              disabled={!canGoToNextMonth}
              onPress={() => setMonth(shiftMonth(month, 1))}
              style={({ pressed }) => [
                styles.arrow,
                pressed && styles.pressed,
                !canGoToNextMonth && styles.disabled,
              ]}>
              <SymbolView
                tintColor={theme.text}
                name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
                size={20}
              />
            </Pressable>
          </View>

          <View style={styles.week}>
            {WEEKDAY_INITIALS.map((initial, i) => (
              <View key={i} style={styles.cell}>
                <ThemedText type="small" themeColor="textSecondary">
                  {initial}
                </ThemedText>
              </View>
            ))}
          </View>

          {weeks.map((week, w) => (
            <View key={w} style={styles.week}>
              {week.map((day, d) =>
                day === null ? (
                  <View key={d} style={styles.cell} />
                ) : (
                  <DayCell
                    key={day}
                    day={day}
                    today={today}
                    selected={day === date}
                    onPress={() => {
                      onSelect(day);
                      onClose();
                    }}
                  />
                ),
              )}
            </View>
          ))}

          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            style={({ pressed }) => [styles.cancel, pressed && styles.pressed]}>
            <ThemedText type="smallBold" themeColor="textSecondary">
              Cancel
            </ThemedText>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function DayCell({
  day,
  today,
  selected,
  onPress,
}: {
  day: string;
  today: string;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const future = isFutureDate(day, today);
  const isToday = day === today;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={formatDateLabel(day, today)}
      accessibilityState={{ selected, disabled: future }}
      disabled={future}
      onPress={onPress}
      style={({ pressed }) => [styles.cell, pressed && styles.pressed]}>
      <View
        style={[
          styles.day,
          selected && { backgroundColor: theme.text },
          !selected && isToday && { borderWidth: 1, borderColor: theme.text },
        ]}>
        <ThemedText
          type={selected || isToday ? 'smallBold' : 'small'}
          style={[selected && { color: theme.background }, future && styles.disabled]}>
          {Number(day.slice(8))}
        </ThemedText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  card: {
    width: '100%',
    maxWidth: Math.min(MaxContentWidth, 380),
    padding: Spacing.three,
    borderRadius: Spacing.three,
    gap: Spacing.one,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.two,
  },
  arrow: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabel: {
    flex: 1,
    textAlign: 'center',
  },
  week: {
    flexDirection: 'row',
  },
  cell: {
    flex: 1,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  day: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancel: {
    alignSelf: 'flex-end',
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    marginTop: Spacing.two,
  },
  pressed: {
    opacity: 0.7,
  },
  disabled: {
    opacity: 0.3,
  },
});
