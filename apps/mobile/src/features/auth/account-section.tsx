import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View } from 'react-native';
import type { Session } from '@supabase/supabase-js';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

import { signInWithGoogle, signOut, watchAuthSession } from './auth-actions';
import { getWebSupabase } from './supabase-web';

export function AccountSection() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    try {
      return watchAuthSession(
        getWebSupabase().auth,
        (nextSession) => {
          setSession(nextSession);
          if (nextSession) setError(null);
          setLoading(false);
        },
        () => {
          setError('Could not restore your session. Please try again.');
          setLoading(false);
        },
      );
    } catch {
      setError('Sign-in is not configured. Contact the app team.');
      setLoading(false);
    }
  }, []);

  if (Platform.OS !== 'web') return null;

  const handleAction = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const auth = getWebSupabase().auth;
      if (session) await signOut(auth);
      else await signInWithGoogle(auth, window.location.origin);
    } catch {
      setError(session ? 'Could not sign out. Please try again.' : 'Could not start Google sign-in. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.section}>
      <ThemedText type="smallBold">Account</ThemedText>
      {loading ? <ActivityIndicator /> : (
        <>
          {session && <ThemedText>Signed in{session.user.email ? ` as ${session.user.email}` : ''}</ThemedText>}
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => void handleAction()} style={styles.button}>
            <ThemedText type="smallBold">{session ? 'Sign out' : 'Continue with Google'}</ThemedText>
          </Pressable>
        </>
      )}
      {error && <ThemedText accessibilityRole="alert">{error}</ThemedText>}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.two, padding: Spacing.four },
  button: { minHeight: 44, justifyContent: 'center' },
});
