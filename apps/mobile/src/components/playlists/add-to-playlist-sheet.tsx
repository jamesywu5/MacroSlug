import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FoodColors } from '@/components/food/tokens';
import { ServingQuantitySelector } from '@/components/food/serving-quantity-selector';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { DEFAULT_SERVINGS } from '@/features/daily-log/entries';
import { formatItemCount, MAX_PLAYLIST_NAME_LENGTH, type MealPlaylist } from '@/features/meal-playlists/model';
import { useTheme } from '@/hooks/use-theme';
import type { FoodItem } from '@/lib/food/types';

/** Which playlist the food goes into: an existing one, or a new one with this name. */
export type PlaylistChoice = { kind: 'existing'; id: string } | { kind: 'new'; name: string };

type Props = {
  /** The food being added. `null` keeps the sheet closed. */
  food: FoodItem | null;
  /** Saved playlists, or `null` while they load. */
  playlists: MealPlaylist[] | null;
  saving: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (choice: PlaylistChoice, quantity: number) => void;
};

/** Bottom sheet to pick (or create) a playlist and a serving amount for a food. */
export function AddToPlaylistSheet({ food, playlists, saving, error, onCancel, onConfirm }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [quantity, setQuantity] = useState(DEFAULT_SERVINGS);
  const [selected, setSelected] = useState<string | 'new' | null>(null);
  const [newName, setNewName] = useState('');

  // Reset every time the sheet opens. Pick the newest playlist, or "new" if there are none.
  useEffect(() => {
    if (!food) return;
    setQuantity(DEFAULT_SERVINGS);
    setNewName('');
    setSelected(null);
  }, [food]);
  useEffect(() => {
    if (food && playlists && selected === null) {
      setSelected(playlists[0]?.id ?? 'new');
    }
  }, [food, playlists, selected]);

  const canSave =
    !saving && (selected === 'new' ? newName.trim().length > 0 : selected !== null && playlists !== null);

  const save = () => {
    if (!canSave || selected === null) return;
    onConfirm(selected === 'new' ? { kind: 'new', name: newName } : { kind: 'existing', id: selected }, quantity);
  };

  return (
    <Modal visible={food !== null} transparent animationType="slide" onRequestClose={onCancel} statusBarTranslucent>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onCancel}
          accessibilityLabel="Close"
          accessibilityRole="button"
        />
        {food && (
          <ThemedView
            style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.four }]}
            accessibilityViewIsModal>
            <View style={[styles.handle, { backgroundColor: theme.backgroundSelected }]} />

            <View style={styles.titleBlock}>
              <ThemedText type="small" themeColor="textSecondary">
                Add to a playlist
              </ThemedText>
              <ThemedText type="subtitle" style={styles.title} numberOfLines={2}>
                {food.name}
              </ThemedText>
            </View>

            <ServingQuantitySelector value={quantity} onChange={setQuantity} />

            <View style={styles.listBlock}>
              <ThemedText type="smallBold">Playlist</ThemedText>
              {playlists === null ? (
                <ActivityIndicator style={styles.loading} />
              ) : (
                <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
                  {playlists.map((p) => (
                    <Option
                      key={p.id}
                      selected={selected === p.id}
                      onPress={() => setSelected(p.id)}
                      title={p.name}
                      detail={formatItemCount(p.items.length)}
                    />
                  ))}
                  <Option
                    selected={selected === 'new'}
                    onPress={() => setSelected('new')}
                    title="+ New playlist"
                  />
                  {selected === 'new' && (
                    <TextInput
                      value={newName}
                      onChangeText={setNewName}
                      placeholder="Name, e.g. Post-gym lunch"
                      placeholderTextColor={theme.textSecondary}
                      maxLength={MAX_PLAYLIST_NAME_LENGTH}
                      autoFocus={playlists.length > 0}
                      returnKeyType="done"
                      onSubmitEditing={save}
                      accessibilityLabel="New playlist name"
                      style={[
                        styles.input,
                        { color: theme.text, backgroundColor: theme.backgroundElement },
                      ]}
                    />
                  )}
                </ScrollView>
              )}
            </View>

            {error && (
              <ThemedText type="small" style={styles.error} accessibilityLiveRegion="assertive">
                {error}
              </ThemedText>
            )}

            <View style={styles.actions}>
              <Pressable
                onPress={onCancel}
                accessibilityRole="button"
                style={[styles.button, { backgroundColor: theme.backgroundElement }]}>
                <ThemedText type="smallBold">Cancel</ThemedText>
              </Pressable>
              <Pressable
                onPress={save}
                disabled={!canSave}
                accessibilityRole="button"
                accessibilityState={{ busy: saving, disabled: !canSave }}
                style={[styles.button, styles.primary, !canSave && styles.disabled]}>
                {saving ? (
                  <ActivityIndicator color={FoodColors.onAccent} />
                ) : (
                  <ThemedText type="smallBold" style={{ color: FoodColors.onAccent }}>
                    Add to Playlist
                  </ThemedText>
                )}
              </Pressable>
            </View>
          </ThemedView>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Option({
  title,
  detail,
  selected,
  onPress,
}: {
  title: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={[
        styles.option,
        { borderColor: selected ? FoodColors.accent : theme.backgroundSelected },
        selected && { backgroundColor: theme.backgroundElement },
      ]}>
      <View
        style={[styles.radio, { borderColor: selected ? FoodColors.accent : theme.textSecondary }]}>
        {selected && <View style={styles.radioDot} />}
      </View>
      <ThemedText type="smallBold" style={styles.optionTitle} numberOfLines={1}>
        {title}
      </ThemedText>
      {detail && (
        <ThemedText type="small" themeColor="textSecondary">
          {detail}
        </ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    gap: Spacing.four,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
  },
  titleBlock: {
    gap: Spacing.one,
  },
  title: {
    fontSize: 24,
    lineHeight: 30,
  },
  listBlock: {
    gap: Spacing.two,
  },
  loading: {
    paddingVertical: Spacing.three,
  },
  list: {
    maxHeight: 240,
  },
  listContent: {
    gap: Spacing.two,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: Spacing.three,
    minHeight: 48,
  },
  optionTitle: {
    flex: 1,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: FoodColors.accent,
  },
  input: {
    minHeight: 48,
    borderRadius: 14,
    paddingHorizontal: Spacing.three,
    fontSize: 16,
  },
  error: {
    color: '#D93025',
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  button: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
    borderRadius: 999,
  },
  primary: {
    backgroundColor: FoodColors.accent,
  },
  disabled: {
    opacity: 0.5,
  },
});
