import type { Session, SupabaseClient } from '@supabase/supabase-js';

import { getGreetingName, requirePublicConfig, signInWithGoogle, signOut, watchAuthSession } from '../auth-actions';

describe('Home greeting', () => {
  it('keeps the supplied given name, including compound names', () => {
    expect(getGreetingName({ given_name: '  Mary Anne  ', full_name: 'Mary Anne Rivera' })).toBe('Mary Anne');
  });

  it('uses the first word of the display name when a given name is missing', () => {
    expect(getGreetingName({ full_name: '  James   Wu ' })).toBe('James');
    expect(getGreetingName({ full_name: 42, name: 'Diana Rivera' })).toBe('Diana');
  });

  it('defaults to Slug without a signed-in profile name', () => {
    expect(getGreetingName()).toBe('Slug');
    expect(getGreetingName({ given_name: ' ', full_name: '', email: 'student@example.com' })).toBe('Slug');
  });
});

describe('S4-1.2 Google sign-in', () => {
  it('S4-1.2 starts Google sign-in and returns to settings', async () => {
    const auth = { signInWithOAuth: jest.fn().mockResolvedValue({ error: null }), signOut: jest.fn() };
    await signInWithGoogle(auth, 'http://localhost:8081');
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google', options: { redirectTo: 'http://localhost:8081/settings' },
    });
  });

  it('S4-1.2 restores and observes a session and unsubscribes', async () => {
    const session = { user: { email: 'student@example.com' } } as Session;
    let callback: (event: string, value: Session | null) => void = () => undefined;
    const unsubscribe = jest.fn();
    const auth = {
      getSession: jest.fn().mockResolvedValue({ data: { session }, error: null }),
      onAuthStateChange: jest.fn((fn) => { callback = fn; return { data: { subscription: { unsubscribe } } }; }),
    } as unknown as SupabaseClient['auth'];
    const onSession = jest.fn();
    const stop = watchAuthSession(auth, onSession, jest.fn());
    await Promise.resolve();
    expect(onSession).toHaveBeenCalledWith(session);
    callback('SIGNED_OUT', null);
    expect(onSession).toHaveBeenLastCalledWith(null);
    stop();
    callback('SIGNED_IN', session);
    expect(onSession).toHaveBeenCalledTimes(2);
    expect(unsubscribe).toHaveBeenCalled();
  });

  it('S4-1.2 signs out and reports provider errors', async () => {
    const auth = { signInWithOAuth: jest.fn().mockResolvedValue({ error: { message: 'failed' } }), signOut: jest.fn().mockResolvedValue({ error: null }) };
    await expect(signInWithGoogle(auth, 'http://localhost:8081')).rejects.toThrow('failed');
    await signOut(auth);
    expect(auth.signOut).toHaveBeenCalled();
    auth.signOut.mockResolvedValue({ error: { message: 'sign out failed' } });
    await expect(signOut(auth)).rejects.toThrow('sign out failed');
  });

  it('S4-1.2 does not replace a newer session with an older restore result', async () => {
    const session = { user: { email: 'student@example.com' } } as Session;
    let callback: (event: string, value: Session | null) => void = () => undefined;
    let resolveSession: (value: { data: { session: Session | null }; error: null }) => void = () => undefined;
    const auth = {
      getSession: () => new Promise((resolve) => { resolveSession = resolve; }),
      onAuthStateChange: (fn: typeof callback) => { callback = fn; return { data: { subscription: { unsubscribe: jest.fn() } } }; },
    } as unknown as SupabaseClient['auth'];
    const onSession = jest.fn();
    watchAuthSession(auth, onSession, jest.fn());
    callback('SIGNED_IN', session);
    resolveSession({ data: { session: null }, error: null });
    await Promise.resolve();
    expect(onSession).toHaveBeenCalledTimes(1);
    expect(onSession).toHaveBeenCalledWith(session);
  });

  it('S4-1.2 reports missing configuration and session errors', async () => {
    expect(() => requirePublicConfig(undefined, undefined)).toThrow('not configured');
    expect(() => requirePublicConfig('https://example.supabase.co', 'sb_secret_example')).toThrow('publishable');
    const auth = {
      getSession: jest.fn().mockResolvedValue({ data: { session: null }, error: { message: 'failed' } }),
      onAuthStateChange: jest.fn(() => ({ data: { subscription: { unsubscribe: jest.fn() } } })),
    } as unknown as SupabaseClient['auth'];
    const onError = jest.fn();
    watchAuthSession(auth, jest.fn(), onError);
    await Promise.resolve();
    expect(onError).toHaveBeenCalled();
  });
});
