import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FoodColors } from '@/components/food/tokens';
import { NewPlaylistSheet } from '@/components/playlists/new-playlist-sheet';
import { NutritionSummary } from '@/components/playlists/nutrition-summary';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import { formatItemCount, playlistTotals, type MealPlaylist } from '@/features/meal-playlists/model';
import { createPlaylist, loadPlaylists } from '@/features/meal-playlists/storage';
import { useTheme } from '@/hooks/use-theme';

function openPlaylist(id: string) {
  router.push({ pathname: '/playlist/[id]', params: { id } });
}

/** Saved meal playlists (S3-3): reusable food combinations with their combined nutrition. */
export default function PlaylistsScreen() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const [playlists, setPlaylists] = useState<MealPlaylist[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const reload = useCallback(() => {
    setError(null);
    return loadPlaylists()
      .then(setPlaylists)
      .catch(() => {
        setPlaylists([]);
        setError("Couldn't load your playlists.");
      });
  }, []);

  // Reload whenever the tab is shown, so foods added from the Menu appear.
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const create = async (name: string) => {
    const playlist = await createPlaylist(name);
    setCreating(false);
    void reload();
    openPlaylist(playlist.id);
  };

  return (
    <ThemedView style={styles.container}>
      <View
        style={[
          styles.header,
          {
            paddingTop:
              Platform.OS === 'web' ? Spacing.six + Spacing.five : insets.top + Spacing.three,
          },
        ]}>
        <View style={styles.headerText}>
          <ThemedText type="subtitle" style={styles.title}>
            Playlists
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Save meals you like and reuse them
          </ThemedText>
        </View>
        <Pressable
          onPress={() => setCreating(true)}
          accessibilityRole="button"
          accessibilityLabel="New playlist"
          style={({ pressed }) => [styles.newButton, pressed && styles.pressed]}>
          <ThemedText type="smallBold" style={{ color: FoodColors.onAccent }}>
            + New
          </ThemedText>
        </Pressable>
      </View>

      {playlists === null ? (
        <View style={styles.centered}>
          <ActivityIndicator />
        </View>
      ) : (
        <FlatList
          data={playlists}
          keyExtractor={(p) => p.id}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: insets.bottom + BottomTabInset + Spacing.four },
          ]}
          ItemSeparatorComponent={() => <View style={{ height: Spacing.three }} />}
          ListHeaderComponent={
            error ? (
              <View style={styles.errorRow}>
                <ThemedText type="small" style={styles.errorText}>
                  {error}
                </ThemedText>
                <Pressable onPress={reload} accessibilityRole="button" hitSlop={8}>
                  <ThemedText type="smallBold">Try again</ThemedText>
                </Pressable>
              </View>
            ) : undefined
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => openPlaylist(item.id)}
              accessibilityRole="button"
              accessibilityLabel={`${item.name}, ${formatItemCount(item.items.length)}`}
              accessibilityHint="Opens the playlist"
              style={({ pressed }) => [
                styles.card,
                { backgroundColor: theme.backgroundElement },
                pressed && styles.pressed,
              ]}>
              <View style={styles.cardHeader}>
                <ThemedText type="smallBold" style={styles.cardTitle} numberOfLines={1}>
                  {item.name}
                </ThemedText>
                <ThemedText type="small" themeColor="textSecondary">
                  {formatItemCount(item.items.length)}
                </ThemedText>
              </View>
              {item.items.length > 0 ? (
                <>
                  <ThemedText type="small" themeColor="textSecondary" numberOfLines={1}>
                    {item.items.map((i) => i.food_name).join(' · ')}
                  </ThemedText>
                  <NutritionSummary totals={playlistTotals(item)} size="compact" />
                </>
              ) : (
                <ThemedText type="small" themeColor="textSecondary">
                  Empty. Add foods from the Menu.
                </ThemedText>
              )}
            </Pressable>
          )}
          ListEmptyComponent={
            error ? undefined : (
              <View style={styles.empty}>
                <ThemedText style={styles.emptyIcon}>♫</ThemedText>
                <ThemedText type="smallBold">No playlists yet</ThemedText>
                <ThemedText type="small" themeColor="textSecondary" style={styles.centerText}>
                  Save a meal you like, such as your usual post-gym lunch, and see its combined
                  calories and macros. Tap + Playlist on any food in the Menu, or make one here.
                </ThemedText>
                <Pressable
                  onPress={() => router.navigate('/menu')}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    { borderColor: theme.backgroundSelected },
                    pressed && styles.pressed,
                  ]}>
                  <ThemedText type="smallBold">Browse the Menu</ThemedText>
                </Pressable>
              </View>
            )
          }
        />
      )}

      <NewPlaylistSheet visible={creating} onCancel={() => setCreating(false)} onCreate={create} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  headerText: {
    flex: 1,
    gap: Spacing.one,
  },
  title: {
    fontSize: 32,
    lineHeight: 40,
  },
  newButton: {
    minHeight: 40,
    paddingHorizontal: Spacing.three,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: FoodColors.accent,
  },
  list: {
    paddingHorizontal: Spacing.four,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    flexGrow: 1,
  },
  card: {
    borderRadius: 18,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  cardTitle: {
    flex: 1,
    fontSize: 16,
  },
  pressed: {
    opacity: 0.7,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.six,
  },
  emptyIcon: {
    fontSize: 40,
    lineHeight: 48,
  },
  centerText: {
    textAlign: 'center',
    maxWidth: 360,
  },
  secondaryButton: {
    marginTop: Spacing.two,
    minHeight: 44,
    paddingHorizontal: Spacing.four,
    borderRadius: 999,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    marginBottom: Spacing.three,
  },
  errorText: {
    flex: 1,
    color: '#D93025',
  },
});
