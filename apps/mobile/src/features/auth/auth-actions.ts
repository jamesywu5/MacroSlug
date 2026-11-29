import type { Session, SupabaseClient } from '@supabase/supabase-js';

export type AuthActionsClient = {
  signInWithOAuth: (options: { provider: 'google'; options: { redirectTo: string } }) => PromiseLike<{ error: { message: string } | null }>;
  signOut: () => PromiseLike<{ error: { message: string } | null }>;
};

export async function signInWithGoogle(auth: AuthActionsClient, origin: string): Promise<void> {
  const { error } = await auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${origin}/settings` },
  });
  if (error) throw new Error(error.message);
}

export async function signOut(auth: AuthActionsClient): Promise<void> {
  const { error } = await auth.signOut();
  if (error) throw new Error(error.message);
}

export function requirePublicConfig(url: string | undefined, key: string | undefined) {
  if (!url || !key) throw new Error('Supabase sign-in is not configured.');
  if (key.startsWith('sb_secret_')) throw new Error('Use the Supabase publishable key for the app.');
  return { url, key };
}
export function watchAuthSession(
  auth: SupabaseClient['auth'],
  onSession: (session: Session | null) => void,
  onError: () => void,
): () => void {
  let active = true;
  let changed = false;
  const { data: { subscription } } = auth.onAuthStateChange((_event, session) => {
    changed = true;
    if (active) onSession(session);
  });
  void auth.getSession().then(({ data, error }) => {
    if (!active) return;
    if (error) onError();
    else if (!changed) onSession(data.session);
  }).catch(() => {
    if (active) onError();
  });
  return () => { active = false; subscription.unsubscribe(); };
}
