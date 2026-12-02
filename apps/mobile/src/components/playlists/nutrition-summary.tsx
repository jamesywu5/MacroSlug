import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { DailyTotals, NutrientTotal } from '@/features/daily-log/totals';
import { useTheme } from '@/hooks/use-theme';

const ROWS = [
  { key: 'calories', label: 'Calories', unit: '' },
  { key: 'protein', label: 'Protein', unit: 'g' },
  { key: 'carbohydrate', label: 'Carbs', unit: 'g' },
  { key: 'fat', label: 'Fat', unit: 'g' },
] as const;

function format(total: NutrientTotal, unit: string, itemCount: number) {
  // Every item is missing this value: show "—", not a misleading 0.
  if (itemCount > 0 && total.missingCount === itemCount) return '—';
  return `${Math.round(total.amount)}${unit}${total.missingCount > 0 ? '+' : ''}`;
}

/**
 * Combined calories and macros for a playlist. A "+" marks a total that leaves
 * out items with no data for that nutrient, so unknown values never look like 0.
 */
export function NutritionSummary({
  totals,
  size = 'large',
}: {
  totals: DailyTotals;
  size?: 'large' | 'compact';
}) {
  const theme = useTheme();
  const anyMissing = ROWS.some(({ key }) => totals[key].missingCount > 0);
  const large = size === 'large';

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.row,
          large && styles.rowLarge,
          large && { backgroundColor: theme.backgroundElement },
        ]}>
        {ROWS.map(({ key, label, unit }) => {
          const total = totals[key];
          const value = format(total, unit, totals.entryCount);
          return (
            <View
              key={key}
              style={styles.cell}
              accessible
              accessibilityLabel={
                value === '—'
                  ? `${label} unknown`
                  : `${label} ${Math.round(total.amount)}${unit ? ' grams' : ''}${
                      total.missingCount > 0 ? `, not counting ${total.missingCount} items with no data` : ''
                    }`
              }>
              <ThemedText
                type={large ? 'subtitle' : 'smallBold'}
                style={large ? styles.largeValue : undefined}
                themeColor={value === '—' ? 'textSecondary' : 'text'}>
                {value}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {label}
              </ThemedText>
            </View>
          );
        })}
      </View>
      {large && anyMissing && (
        <ThemedText type="small" themeColor="textSecondary">
          + Some items have no data for this, so the real total is higher.
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
  },
  rowLarge: {
    borderRadius: 16,
    paddingVertical: Spacing.three,
  },
  cell: {
    flex: 1,
    alignItems: 'center',
  },
  largeValue: {
    fontSize: 22,
    lineHeight: 28,
  },
});
