import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FoodColors } from '@/components/food/tokens';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { checkPlaylistName, MAX_PLAYLIST_NAME_LENGTH } from '@/features/meal-playlists/model';
import { useTheme } from '@/hooks/use-theme';

/**
 * Bottom sheet that asks for a playlist name. Used to create a playlist and to
 * rename one (pass `initialName` and a different `title` / `actionLabel`).
 */
export function NewPlaylistSheet({
  visible,
  onCancel,
  onCreate,
  initialName = '',
  title = 'New playlist',
  actionLabel = 'Create',
}: {
  visible: boolean;
  onCancel: () => void;
  /** Should save and close the sheet. A thrown error is shown in the sheet. */
  onCreate: (name: string) => Promise<void>;
  initialName?: string;
  title?: string;
  actionLabel?: string;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState(initialName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setName(initialName);
      setError(null);
    }
  }, [visible, initialName]);

  const submit = async () => {
    if (saving) return;
    const check = checkPlaylistName(name);
    if (!check.ok) {
      setError(check.error);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onCreate(check.name);
    } catch {
      setError("Couldn't save the playlist. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onCancel} statusBarTranslucent>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onCancel}
          accessibilityLabel="Close"
          accessibilityRole="button"
        />
        <ThemedView
          style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.four }]}
          accessibilityViewIsModal>
          <View style={[styles.handle, { backgroundColor: theme.backgroundSelected }]} />
          <ThemedText type="subtitle" style={styles.title}>
            {title}
          </ThemedText>
          <TextInput
            value={name}
            onChangeText={(v) => {
              setName(v);
              setError(null);
            }}
            placeholder="Name, e.g. Post-gym lunch"
            placeholderTextColor={theme.textSecondary}
            maxLength={MAX_PLAYLIST_NAME_LENGTH}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={submit}
            accessibilityLabel="Playlist name"
            style={[styles.input, { color: theme.text, backgroundColor: theme.backgroundElement }]}
          />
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
              onPress={submit}
              disabled={saving}
              accessibilityRole="button"
              accessibilityState={{ busy: saving, disabled: saving }}
              style={[styles.button, styles.primary]}>
              {saving ? (
                <ActivityIndicator color={FoodColors.onAccent} />
              ) : (
                <ThemedText type="smallBold" style={{ color: FoodColors.onAccent }}>
                  {actionLabel}
                </ThemedText>
              )}
            </Pressable>
          </View>
        </ThemedView>
      </KeyboardAvoidingView>
    </Modal>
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
    gap: Spacing.three,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: 3,
  },
  title: {
    fontSize: 24,
    lineHeight: 30,
  },
  input: {
    minHeight: 50,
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
    marginTop: Spacing.two,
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
});
