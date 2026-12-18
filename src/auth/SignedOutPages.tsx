import { useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { CreateAccount } from './CreateAccount';
import { CheckEmail, SendLinkForm } from './EmailScreens';
import { leaveAuthLink, type AuthLink, type EmailLinkKind } from './authLink';
import { AuthPage } from './AuthPage';
import { LoginPage } from './LoginPage';
import styles from './AuthPage.module.css';

type Screen =
  | { name: 'signIn' }
  | { name: 'create' }
  | { name: 'forgot' }
  | { name: 'sent'; kind: EmailLinkKind }
  | { name: 'expired'; kind: EmailLinkKind };

/**
 * Everything before signing in, on the one sticky note: sign in, create an account, check
 * your email, forgot password, and a link from an email that has run out, or a return from
 * Google's page without signing in (`link`). The email
 * typed on one screen carries over to the next.
 */
export function SignedOutPages({ client, link }: { client: SupabaseClient; link: AuthLink | null }) {
  const [screen, setScreen] = useState<Screen>(() => {
    if (!link?.failed) return { name: 'signIn' };
    leaveAuthLink();
    // back from Google without signing in: the sign-in note says so
    return link.kind === 'google' ? { name: 'signIn' } : { name: 'expired', kind: link.kind };
  });
  const googleFailed = link?.kind === 'google' && link.failed;
  const [email, setEmail] = useState('');
  // after the first screen, each new one takes focus (see NoteHeading)
  const [moved, setMoved] = useState(false);
  const go = (next: Screen) => {
    setScreen(next);
    setMoved(true);
  };

  const goTo = (text: string, to: Screen) => (
    <button type="button" className={styles.link} onClick={() => go(to)}>
      {text}
    </button>
  );
  const below =
    screen.name === 'signIn' ? (
      <>
        <span>New here?</span>
        {goTo('Create an account', { name: 'create' })}
      </>
    ) : screen.name === 'create' ? (
      <>
        <span>Have an account?</span>
        {goTo('Sign in', { name: 'signIn' })}
      </>
    ) : (
      goTo('Back to sign in', { name: 'signIn' })
    );

  return (
    <AuthPage below={below}>
      {screen.name === 'signIn' && (
        <LoginPage
          client={client}
          email={email}
          onEmailChange={setEmail}
          focus={moved}
          onForgot={() => go({ name: 'forgot' })}
          onConfirmationSent={() => go({ name: 'sent', kind: 'signup' })}
          googleFailed={googleFailed && !moved}
        />
      )}
      {screen.name === 'create' && (
        <CreateAccount
          client={client}
          email={email}
          onEmailChange={setEmail}
          focus={moved}
          onCreated={() => go({ name: 'sent', kind: 'signup' })}
          onSignIn={() => go({ name: 'signIn' })}
        />
      )}
      {(screen.name === 'forgot' || screen.name === 'expired') && (
        <SendLinkForm
          key={screen.name}
          client={client}
          kind={screen.name === 'forgot' ? 'recovery' : screen.kind}
          expired={screen.name === 'expired'}
          email={email}
          onEmailChange={setEmail}
          focus={moved}
          onSent={() => go({ name: 'sent', kind: screen.name === 'forgot' ? 'recovery' : screen.kind })}
        />
      )}
      {screen.name === 'sent' && <CheckEmail client={client} kind={screen.kind} email={email.trim()} focus={moved} />}
    </AuthPage>
  );
}
