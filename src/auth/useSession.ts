import { useEffect, useState } from 'react';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { hasPassword } from './account';

/** Who's signed in. */
export interface SignedIn {
  userId: string;
  email: string;
  /** Can sign in with a password (not only with Google): Settings offers to change it, or set one. */
  hasPassword: boolean;
}

/** The last person signed in on this device, kept until they sign out. */
const LAST_USER_KEY = 'taskmaster:last-user';

function remember(user: User): SignedIn {
  const signedIn = { userId: user.id, email: user.email ?? '', hasPassword: hasPassword(user) };
  try {
    localStorage.setItem(LAST_USER_KEY, JSON.stringify(signedIn));
  } catch {
    // storage unavailable: the app just can't open offline once the sign-in runs out
  }
  return signedIn;
}

function lastUser(): SignedIn | null {
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_USER_KEY) ?? 'null') as Partial<SignedIn> | null;
    return typeof saved?.userId === 'string' && typeof saved.email === 'string'
      ? { userId: saved.userId, email: saved.email, hasPassword: saved.hasPassword !== false }
      : null;
  } catch {
    return null;
  }
}

function forget() {
  try {
    localStorage.removeItem(LAST_USER_KEY);
  } catch {
    // nothing to forget
  }
}

/**
 * Who's signed in: undefined while checking, null when signed out.
 *
 * A sign-in has to be renewed every hour, which needs a connection. Opened offline after
 * that, Supabase keeps trying for up to 30 seconds, then reports no session, but keeps it
 * and renews it once back online. So opened offline, the app carries on straight away as
 * the last person signed in on this device, with the data kept on the device.
 */
export function useSession(client: SupabaseClient): SignedIn | null | undefined {
  const [session, setSession] = useState<SignedIn | null | undefined>(() =>
    navigator.onLine === false ? (lastUser() ?? undefined) : undefined,
  );

  useEffect(() => {
    // Fires immediately with the stored session (INITIAL_SESSION), then on every sign-in/out.
    const { data } = client.auth.onAuthStateChange((event, next) => {
      if (next) {
        setSession(remember(next.user));
        return;
      }
      const last = lastUser();
      if (event === 'INITIAL_SESSION' && last && navigator.onLine === false) {
        setSession(last);
        return;
      }
      forget();
      setSession(null);
    });

    // Back online: renew the sign-in, which reports the session again. If it's been ended
    // (e.g. signed out everywhere), Supabase reports that too. A renewal that fails because
    // the connection is still shaky (an error) changes nothing; it's tried again later.
    const online = () => {
      void client.auth.getSession().then(({ data: { session: current }, error }) => {
        if (!current && !error) {
          forget();
          setSession(null);
        }
      });
    };
    window.addEventListener('online', online);
    return () => {
      data.subscription.unsubscribe();
      window.removeEventListener('online', online);
    };
  }, [client]);

  return session;
}
