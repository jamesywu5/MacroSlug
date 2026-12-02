import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatServings, MAX_SERVINGS, MIN_SERVINGS, stepServingQuantity, type DailyLogEntry } from './entries';
import type { LoggedFoodItem } from './logged-food-items';

/** The foods logged on one day. Renders nothing when there are none. */
export function LoggedFoodList({ items, entries, onSaveQuantity, onRemoveEntry }: {
  items: readonly LoggedFoodItem[];
  entries: readonly DailyLogEntry[];
  onSaveQuantity: (id: string, quantity: number) => Promise<void>;
  onRemoveEntry: (id: string) => Promise<void>;
}) {
  const theme = useTheme();
  if (items.length === 0) return null;

  return (
    <View style={[styles.list, { backgroundColor: theme.backgroundElement }]}>
      {items.map((item, index) => (
        <LoggedFoodRow
          key={item.id}
          item={item}
          quantity={entries[index].serving_quantity}
          onSaveQuantity={onSaveQuantity}
          onRemoveEntry={onRemoveEntry}
          divider={index > 0}
        />
      ))}
    </View>
  );
}

function LoggedFoodRow({ item, quantity, onSaveQuantity, onRemoveEntry, divider }: {
  item: LoggedFoodItem;
  quantity: number;
  onSaveQuantity: (id: string, quantity: number) => Promise<void>;
  onRemoveEntry: (id: string) => Promise<void>;
  divider: boolean;
}) {
  const theme = useTheme();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(quantity);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [removal, setRemoval] = useState<'idle' | 'confirming' | 'removing' | 'failed'>('idle');
  const removing = removal === 'removing';

  const confirmRemoval = async () => {
    setRemoval('removing');
    try {
      await onRemoveEntry(item.id);
      setRemoval('idle');
    } catch {
      setRemoval('failed');
    }
  };

  const save = async () => {
    setSaving(true);
    setError(false);
    try {
      await onSaveQuantity(item.id, draft);
      setEditing(false);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  };
  return (
        <View style={[styles.row, divider && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.backgroundSelected }]}>
          <View accessible accessibilityLabel={`${item.name}, ${item.servingsText}, ${item.caloriesText}, ${item.macrosText}`}>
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
          {removal !== 'idle' ? (
            <View style={styles.edit}>
              <ThemedText type="smallBold" accessibilityLiveRegion="polite">
                Remove {item.name} from your log?
              </ThemedText>
              {removal === 'failed' && (
                <ThemedText themeColor="error" accessibilityLiveRegion="polite">
                  Could not remove this entry. Please try again.
                </ThemedText>
              )}
              <View style={styles.controls}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Cancel removing ${item.name}`}
                  disabled={removing}
                  onPress={() => setRemoval('idle')}
                  style={styles.button}>
                  <ThemedText>Cancel</ThemedText>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Confirm removal of ${item.name}`}
                  disabled={removing}
                  onPress={confirmRemoval}
                  style={styles.button}>
                  <ThemedText type="smallBold" themeColor="error">
                    {removing ? 'Removing…' : 'Remove entry'}
                  </ThemedText>
                </Pressable>
              </View>
            </View>
          ) : !editing ? (
            <View style={styles.controls}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Edit servings for ${item.name}`}
                onPress={() => { setDraft(quantity); setError(false); setEditing(true); }} style={styles.button}>
                <ThemedText type="smallBold">Edit servings</ThemedText>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remove ${item.name} from your log`}
                onPress={() => setRemoval('confirming')}
                style={styles.button}>
                <ThemedText type="smallBold" themeColor="error">Remove</ThemedText>
              </Pressable>
            </View>
          ) : (
            <View style={styles.edit}>
              <View style={styles.controls}>
                <Pressable accessibilityRole="button" accessibilityLabel={`Decrease servings for ${item.name}`}
                  disabled={saving || draft <= MIN_SERVINGS} onPress={() => setDraft((value) => stepServingQuantity(value, -1))} style={styles.button}>
                  <ThemedText>−</ThemedText>
                </Pressable>
                <ThemedText accessibilityLiveRegion="polite">{formatServings(draft)}</ThemedText>
                <Pressable accessibilityRole="button" accessibilityLabel={`Increase servings for ${item.name}`}
                  disabled={saving || draft >= MAX_SERVINGS} onPress={() => setDraft((value) => stepServingQuantity(value, 1))} style={styles.button}>
                  <ThemedText>+</ThemedText>
                </Pressable>
              </View>
              {error && <ThemedText themeColor="error">Could not save. Please try again.</ThemedText>}
              <View style={styles.controls}>
                <Pressable accessibilityRole="button" disabled={saving} onPress={() => setEditing(false)} style={styles.button}>
                  <ThemedText>Cancel</ThemedText>
                </Pressable>
                <Pressable accessibilityRole="button" disabled={saving} onPress={save} style={styles.button}>
                  <ThemedText type="smallBold">{saving ? 'Saving…' : 'Save'}</ThemedText>
                </Pressable>
              </View>
            </View>
          )}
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
  edit: { gap: Spacing.one },
  controls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.two },
  button: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center', alignSelf: 'flex-start', paddingHorizontal: Spacing.two },
});
