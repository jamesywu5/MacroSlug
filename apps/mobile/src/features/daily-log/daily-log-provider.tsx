import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { watchAuthSession } from '../auth/auth-actions';
import { getWebSupabase } from '../auth/supabase-web';
import { createAccountDailyLog } from './account-api';
import { guestDailyLog } from './storage';
import type { DailyLog } from './storage-core';

const DailyLogContext = createContext<{
  scope: string;
  log: DailyLog | null;
  retrySession: () => void;
} | null>(null);

const webAuthConfigured = Platform.OS === 'web' &&
  Boolean(process.env.EXPO_PUBLIC_SUPABASE_URL && process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

export function DailyLogProvider({ children }: { children: ReactNode }) {
  const [scope, setScope] = useState(webAuthConfigured ? 'loading' : 'guest');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!webAuthConfigured) return;
    let active = true;
    let unsubscribe: (() => void) | undefined;
    void Promise.resolve().then(() => {
      if (!active) return;
      unsubscribe = watchAuthSession(
        getWebSupabase().auth,
        (session) => setScope(session?.user.id ?? 'guest'),
        () => setScope('error'),
      );
    }).catch(() => {
      if (active) setScope('error');
    });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [attempt]);

  const value = useMemo(() => {
    let log: DailyLog | null = null;
    if (scope === 'guest') {
      log = guestDailyLog;
    } else if (scope !== 'loading' && scope !== 'error') {
      log = createAccountDailyLog(process.env.EXPO_PUBLIC_API_URL, async () => {
        const { data, error } = await getWebSupabase().auth.getSession();
        // A screen opened under one account must not write to a different account.
        if (error || !data.session || data.session.user.id !== scope) {
          throw new Error('The daily log session changed. Please try again.');
        }
        return data.session.access_token;
      });
    }
    return {
      scope,
      log,
      retrySession: () => {
        if (scope !== 'error') return;
        setScope('loading');
        setAttempt((previous) => previous + 1);
      },
    };
  }, [scope]);

  return <DailyLogContext.Provider value={value}>{children}</DailyLogContext.Provider>;
}

export function useDailyLog() {
  const access = useContext(DailyLogContext);
  if (!access) throw new Error('DailyLogProvider is missing.');
  return access;
}
