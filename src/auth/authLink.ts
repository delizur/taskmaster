import type { AuthError, SupabaseClient } from '@supabase/supabase-js';

/**
 * The links that bring someone back to the app signed in: from Taskmaster's emails, and from
 * Google's sign-in page. Each kind opens its own page, so the app knows which it was even
 * when it failed (Supabase only says it failed, not what for). Add `<your address>/**` to
 * Supabase's redirect URLs so these are allowed; see README.
 */
export type LinkKind = 'signup' | 'recovery' | 'google';

/** The links sent by email. */
export type EmailLinkKind = Exclude<LinkKind, 'google'>;

const PATHS: Record<LinkKind, string> = {
  signup: '/welcome',
  recovery: '/new-password',
  google: '/signed-in',
};

/** Where an email link of this kind opens the app. */
export function linkRedirect(kind: LinkKind): string {
  return `${window.location.origin}${PATHS[kind]}`;
}

export interface AuthLink {
  kind: LinkKind;
  /** The link had run out or was already used; or Google's sign-in was cancelled or failed. */
  failed: boolean;
}

/**
 * The email link the app was opened from, if any. Supabase reads the sign-in from the link
 * itself (and then takes it out of the address); this only notes which kind it was and
 * whether it failed, before that happens.
 */
export function readAuthLink(location: Pick<Location, 'pathname' | 'hash' | 'search'>): AuthLink | null {
  const kind = (Object.keys(PATHS) as LinkKind[]).find((k) => location.pathname === PATHS[k]);
  if (!kind) return null;
  const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
  const query = new URLSearchParams(location.search);
  const failed = ['error', 'error_code', 'error_description'].some((key) => hash.has(key) || query.has(key));
  return { kind, failed };
}

/** Read once, as the app starts: imported by supabase.ts so it runs before Supabase reads the link. */
export const openedFrom: AuthLink | null = typeof window === 'undefined' ? null : readAuthLink(window.location);

/** Back to the plain address, so reloading doesn't act on the link again. */
export function leaveAuthLink(): void {
  window.history.replaceState(null, '', '/');
}

/**
 * Sends (again) an email with a link: to confirm a new account, or to choose a new password.
 * For a new password, Supabase answers the same whether or not there's an account, so as not
 * to give away who has one.
 */
export async function sendLink(client: SupabaseClient, kind: EmailLinkKind, email: string): Promise<AuthError | null> {
  const { error } =
    kind === 'signup'
      ? await client.auth.resend({ type: 'signup', email, options: { emailRedirectTo: linkRedirect('signup') } })
      : await client.auth.resetPasswordForEmail(email, { redirectTo: linkRedirect('recovery') });
  return error;
}
