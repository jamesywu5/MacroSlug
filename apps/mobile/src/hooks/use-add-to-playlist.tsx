import { useCallback, useEffect, useRef, useState } from 'react';

import { LogConfirmation } from '@/components/food/log-confirmation';
import { AddToPlaylistSheet, type PlaylistChoice } from '@/components/playlists/add-to-playlist-sheet';
import { BottomTabInset } from '@/constants/theme';
import { formatServings } from '@/features/daily-log/entries';
import type { MealPlaylist } from '@/features/meal-playlists/model';
import { addFoodToPlaylist, createPlaylist, loadPlaylists } from '@/features/meal-playlists/storage';
import type { FoodItem } from '@/lib/food/types';

const CONFIRMATION_MS = 3000;

/**
 * The whole add-to-playlist flow for a screen: call `openAddToPlaylist(food)`
 * from a button, and render `addToPlaylistUI` once anywhere in the screen.
 */
export function useAddToPlaylist({ bottomOffset = BottomTabInset }: { bottomOffset?: number } = {}) {
  const [food, setFood] = useState<FoodItem | null>(null);
  const [playlists, setPlaylists] = useState<MealPlaylist[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const openAddToPlaylist = useCallback((item: FoodItem) => {
    setError(null);
    setPlaylists(null);
    setFood(item);
    loadPlaylists()
      .then(setPlaylists)
      .catch(() => {
        setPlaylists([]);
        setError("Couldn't load your playlists. You can still make a new one.");
      });
  }, []);

  const close = useCallback(() => {
    if (!saving) setFood(null);
  }, [saving]);

  const confirm = useCallback(
    async (choice: PlaylistChoice, quantity: number) => {
      if (!food || saving) return;
      setSaving(true);
      setError(null);
      try {
        const target =
          choice.kind === 'new'
            ? await createPlaylist(choice.name)
            : playlists?.find((p) => p.id === choice.id);
        if (!target) throw new Error('missing playlist');
        await addFoodToPlaylist(target.id, food, quantity);
        setFood(null);
        setMessage(`Added ${formatServings(quantity)} of ${food.name.trim()} to ${target.name}`);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => setMessage(null), CONFIRMATION_MS);
      } catch (e) {
        setError(
          e instanceof RangeError ? e.message : "Couldn't add this to the playlist. Please try again.",
        );
      } finally {
        setSaving(false);
      }
    },
    [food, saving, playlists],
  );

  const addToPlaylistUI = (
    <>
      <AddToPlaylistSheet
        food={food}
        playlists={playlists}
        saving={saving}
        error={error}
        onCancel={close}
        onConfirm={confirm}
      />
      <LogConfirmation message={message} bottomOffset={bottomOffset} />
    </>
  );

  return { openAddToPlaylist, addToPlaylistUI };
}
