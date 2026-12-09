import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LogConfirmation } from '@/components/food/log-confirmation';
import { FoodColors } from '@/components/food/tokens';
import { NewPlaylistSheet } from '@/components/playlists/new-playlist-sheet';
import { NutritionSummary } from '@/components/playlists/nutrition-summary';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useDailyLog } from '@/features/daily-log/daily-log-provider';
import {
  formatServings,
  MAX_SERVINGS,
  MIN_SERVINGS,
  stepServingQuantity,
} from '@/features/daily-log/entries';
import {
  formatItemCount,
  playlistLoggedMessage,
  playlistTotals,
  type MealPlaylist,
  type MealPlaylistItem,
} from '@/features/meal-playlists/model';
import {
  deletePlaylist,
  loadPlaylist,
  removeItem,
  renamePlaylist,
  updateItemQuantity,
} from '@/features/meal-playlists/storage';
import { useTheme } from '@/hooks/use-theme';

const CONFIRMATION_MS = 3000;
/** Height of the footer button, so the confirmation sits above it. */
const FOOTER_HEIGHT = 52 + Spacing.three + Spacing.two;

/** One meal playlist: its foods, combined nutrition, and a button to log it all. */
export default function PlaylistScreen() {
  const { log, retrySession } = useDailyLog();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const [playlist, setPlaylist] = useState<MealPlaylist | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [logging, setLogging] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      loadPlaylist(id)
        .then((p) => active && setPlaylist(p))
        .catch(() => active && setError("Couldn't load this playlist."));
      return () => {
        active = false;
      };
    }, [id]),
  );

  const close = () => (router.canGoBack() ? router.back() : router.replace('/playlists'));

  /** Runs a change and shows the saved result, or an error if it failed. */
  const change = async (run: () => Promise<MealPlaylist>) => {
    setError(null);
    try {
      setPlaylist(await run());
    } catch {
      setError("Couldn't save that change. Please try again.");
    }
  };

  const logAll = async () => {
    if (!playlist || logging || playlist.items.length === 0) return;
    setLogging(true);
    setError(null);
    try {
      if (!log) {
        retrySession();
        throw new Error('Daily log is unavailable.');
      }
      await log.addItemsToLog(playlist.items);
      setMessage(playlistLoggedMessage(playlist));
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setMessage(null), CONFIRMATION_MS);
    } catch {
      setError("Couldn't add this playlist to your log. Please try again.");
    } finally {
      setLogging(false);
    }
  };

  const remove = async () => {
    if (!playlist) return;
    if (!confirmDelete) {
      // Ask for a second tap, and forget it after a few seconds.
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 4000);
      return;
    }
    try {
      await deletePlaylist(playlist.id);
      close();
    } catch {
      setError("Couldn't delete the playlist. Please try again.");
    }
  };

  return (
    <ThemedView style={styles.container}>
      <View
        style={[
          styles.topBar,
          { paddingTop: Platform.OS === 'android' ? insets.top + Spacing.two : Spacing.three },
        ]}>
        {playlist ? (
          <Pressable
            onPress={() => setRenaming(true)}
            accessibilityRole="button"
            accessibilityLabel="Rename playlist"
            hitSlop={6}
            style={({ pressed }) => [
              styles.pill,
              { backgroundColor: theme.backgroundElement },
              pressed && styles.pressed,
            ]}>
            <ThemedText type="smallBold">✎  Rename</ThemedText>
          </Pressable>
        ) : (
          <View />
        )}
        <Pressable
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={6}
          style={({ pressed }) => [
            styles.pill,
            { backgroundColor: theme.backgroundElement },
            pressed && styles.pressed,
          ]}>
          <ThemedText type="smallBold">Close</ThemedText>
        </Pressable>
      </View>

      {playlist === undefined && !error ? (
        <View style={styles.centered}>
          <ActivityIndicator />
        </View>
      ) : !playlist ? (
        <View style={styles.centered}>
          <ThemedText type="smallBold">{error ?? 'Playlist not found'}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
            {error ? 'Close this and try again.' : 'It may have been deleted.'}
          </ThemedText>
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.titleBlock}>
              <ThemedText type="subtitle" style={styles.title}>
                {playlist.name}
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                {formatItemCount(playlist.items.length)}
              </ThemedText>
            </View>

            <View style={styles.section}>
              <ThemedText type="smallBold">Combined nutrition</ThemedText>
              <NutritionSummary totals={playlistTotals(playlist)} />
            </View>

            {error && (
              <ThemedText type="small" style={styles.error} accessibilityLiveRegion="assertive">
                {error}
              </ThemedText>
            )}

            <View style={styles.section}>
              <ThemedText type="smallBold">Foods</ThemedText>
              {playlist.items.length === 0 ? (
                <View style={[styles.emptyItems, { backgroundColor: theme.backgroundElement }]}>
                  <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
                    No foods yet. Tap + Playlist on a food in the Menu to add it here.
                  </ThemedText>
                  <Pressable
                    onPress={() => router.navigate('/menu')}
                    accessibilityRole="button"
                    hitSlop={8}>
                    <ThemedText type="smallBold">Browse the Menu</ThemedText>
                  </Pressable>
                </View>
              ) : (
                playlist.items.map((item) => (
                  <ItemRow
                    key={item.id}
                    item={item}
                    onChangeQuantity={(q) =>
                      change(() => updateItemQuantity(playlist.id, item.id, q))
                    }
                    onRemove={() => change(() => removeItem(playlist.id, item.id))}
                  />
                ))
              )}
            </View>

            <Pressable
              onPress={remove}
              accessibilityRole="button"
              style={styles.deleteButton}>
              <ThemedText type="smallBold" style={styles.deleteText}>
                {confirmDelete ? 'Tap again to delete this playlist' : 'Delete playlist'}
              </ThemedText>
            </Pressable>
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.three }]}>
            <Pressable
              onPress={logAll}
              disabled={logging || playlist.items.length === 0}
              accessibilityRole="button"
              accessibilityState={{
                busy: logging,
                disabled: logging || playlist.items.length === 0,
              }}
              style={({ pressed }) => [
                styles.logButton,
                playlist.items.length === 0 && styles.disabled,
                pressed && { opacity: 0.8 },
              ]}>
              {logging ? (
                <ActivityIndicator color={FoodColors.onAccent} />
              ) : (
                <ThemedText type="smallBold" style={{ color: FoodColors.onAccent }}>
                  Add all to today&apos;s log
                </ThemedText>
              )}
            </Pressable>
          </View>

          <NewPlaylistSheet
            visible={renaming}
            title="Rename playlist"
            actionLabel="Save"
            initialName={playlist.name}
            onCancel={() => setRenaming(false)}
            onCreate={async (name) => {
              setPlaylist(await renamePlaylist(playlist.id, name));
              setRenaming(false);
            }}
          />
        </>
      )}

      <LogConfirmation message={message} bottomOffset={FOOTER_HEIGHT} />
    </ThemedView>
  );
}

function ItemRow({
  item,
  onChangeQuantity,
  onRemove,
}: {
  item: MealPlaylistItem;
  onChangeQuantity: (quantity: number) => void;
  onRemove: () => void;
}) {
  const theme = useTheme();
  const q = item.serving_quantity;
  const calories =
    item.calories === null ? 'Calories unknown' : `${Math.round(item.calories * q)} cal`;

  return (
    <View style={[styles.item, { backgroundColor: theme.backgroundElement }]}>
      <View style={styles.itemText}>
        <ThemedText type="smallBold" numberOfLines={2}>
          {item.food_name}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {`${formatServings(q)} · ${calories}`}
        </ThemedText>
      </View>
      <View style={styles.stepper} accessibilityLabel={`${item.food_name}, ${formatServings(q)}`}>
        <StepButton
          label="−"
          a11y={`Fewer servings of ${item.food_name}`}
          disabled={q <= MIN_SERVINGS}
          onPress={() => onChangeQuantity(stepServingQuantity(q, -1))}
        />
        <ThemedText type="smallBold" style={styles.qty}>
          {q}
        </ThemedText>
        <StepButton
          label="+"
          a11y={`More servings of ${item.food_name}`}
          disabled={q >= MAX_SERVINGS}
          onPress={() => onChangeQuantity(stepServingQuantity(q, 1))}
        />
      </View>
      <Pressable
        onPress={onRemove}
        accessibilityRole="button"
        accessibilityLabel={`Remove ${item.food_name}`}
        hitSlop={8}
        style={styles.remove}>
        <ThemedText type="smallBold" themeColor="textSecondary">
          ✕
        </ThemedText>
      </Pressable>
    </View>
  );
}

function StepButton({
  label,
  a11y,
  disabled,
  onPress,
}: {
  label: string;
  a11y: string;
  disabled: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={{ disabled }}
      style={[styles.step, { backgroundColor: theme.background }, disabled && styles.disabled]}>
      <ThemedText type="smallBold">{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  content: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.four,
    gap: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  pill: {
    minHeight: 36,
    paddingHorizontal: Spacing.three,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  titleBlock: {
    gap: Spacing.one,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
  },
  section: {
    gap: Spacing.two,
  },
  emptyItems: {
    borderRadius: 16,
    padding: Spacing.four,
    alignItems: 'center',
    gap: Spacing.two,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    borderRadius: 16,
    padding: Spacing.three,
  },
  itemText: {
    flex: 1,
    gap: 2,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  step: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qty: {
    minWidth: 28,
    textAlign: 'center',
  },
  remove: {
    paddingHorizontal: Spacing.one,
  },
  deleteButton: {
    alignSelf: 'center',
    paddingVertical: Spacing.three,
  },
  deleteText: {
    color: '#D93025',
  },
  error: {
    color: '#D93025',
  },
  footer: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  logButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 52,
    borderRadius: 999,
    backgroundColor: FoodColors.accent,
  },
  disabled: {
    opacity: 0.4,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    padding: Spacing.four,
  },
  centerText: {
    textAlign: 'center',
  },
});
