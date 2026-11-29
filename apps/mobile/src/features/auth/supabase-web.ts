import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { requirePublicConfig } from './auth-actions';

let client: SupabaseClient | undefined;

export function getWebSupabase(): SupabaseClient {
  if (!client) {
    const config = requirePublicConfig(
      process.env.EXPO_PUBLIC_SUPABASE_URL,
      process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    );
    client = createClient(config.url, config.key, {
      auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true },
    });
  }
  return client;
}
