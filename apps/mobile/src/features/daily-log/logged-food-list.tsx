import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { LoggedFoodItem } from './logged-food-items';

/** The foods logged on one day. Renders nothing when there are none. */
export function LoggedFoodList({ items }: { items: readonly LoggedFoodItem[] }) {
  const theme = useTheme();
  if (items.length === 0) return null;

  return (
    <View style={[styles.list, { backgroundColor: theme.backgroundElement }]}>
      {items.map((item, index) => (
        <View
          key={item.id}
          accessible
          accessibilityLabel={`${item.name}, ${item.servingsText}, ${item.caloriesText}, ${item.macrosText}`}
          style={[
            styles.row,
            index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.backgroundSelected },
          ]}>
          <View style={styles.rowTop}>
            <ThemedText type="smallBold" style={styles.name} numberOfLines={2}>
              {item.name}
            </ThemedText>
            <ThemedText type="smallBold">{item.caloriesText}</ThemedText>
          </View>
          <View style={styles.rowBottom}>
            <ThemedText type="small" themeColor="textSecondary">
              {item.servingsText}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {item.macrosText}
            </ThemedText>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    borderRadius: Spacing.three,
    paddingHorizontal: Spacing.three,
  },
  row: {
    gap: Spacing.one,
    paddingVertical: Spacing.three,
  },
  rowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: Spacing.three,
  },
  name: {
    flex: 1,
  },
  rowBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
});
