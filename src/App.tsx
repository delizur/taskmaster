import { useMemo, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import type { SupabaseClient } from '@supabase/supabase-js';
import { changePassword, deleteAccount } from './auth/account';
import { leaveAuthLink, openedFrom } from './auth/authLink';
import { NewPasswordPage } from './auth/NewPasswordPage';
import { SignedOutPages } from './auth/SignedOutPages';
import { useSession } from './auth/useSession';
import { Layout } from './components/Layout';
import { AppLoading } from './components/LoadState';
import { CalendarPage } from './pages/CalendarPage';
import { ChoresPage } from './pages/ChoresPage';
import { HomePage } from './pages/HomePage';
import { SettingsPage } from './pages/SettingsPage';
import { CachedRepository } from './storage/CachedRepository';
import { RepositoryContext } from './storage/RepositoryContext';
import { IndexedDbSnapshotStore } from './storage/SnapshotStore';
import { SupabaseRepository } from './storage/SupabaseRepository';
import { SyncProblems } from './toast/SyncProblems';
import { ToastHost } from './toast/ToastHost';

const snapshots = new IndexedDbSnapshotStore();

export function App({ client }: { client: SupabaseClient }) {
  const session = useSession(client);
  const userId = session?.userId;
  // the email link the app was opened from, if any, until it's been dealt with
  const [link, setLink] = useState(openedFrom);
  // the signed-in person's data, with a copy kept on this device (see CachedRepository)
  const repository = useMemo(
    () => (userId ? new CachedRepository(new SupabaseRepository(client), snapshots, userId) : null),
    [client, userId],
  );

  if (session === undefined) return <AppLoading />;
  // a new-password link signs in first; the app opens once the password is chosen
  if (session && link?.kind === 'recovery' && !link.failed) {
    const done = () => {
      leaveAuthLink();
      setLink(null);
    };
    return <NewPasswordPage client={client} email={session.email} onDone={done} />;
  }
  if (session === null || !repository) return <SignedOutPages client={client} link={link} />;
  // forget this person's copy (and changes not sent yet), so the next person on this device
  // can't see it; Settings warns first if there are unsent changes
  const signOut = () => void repository.clear().then(() => client.auth.signOut({ scope: 'local' }));
  // gone from the database: forget the copy here too, and the sign-in (which no longer works)
  const removeAccount = async () => {
    await deleteAccount(client);
    await repository.clear();
    await client.auth.signOut({ scope: 'local' });
  };

  return (
    <RepositoryContext value={repository}>
      <ToastHost>
        <SyncProblems />
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<HomePage />} />
              <Route path="chores" element={<ChoresPage />} />
              <Route path="chores/:categoryId" element={<ChoresPage />} />
              <Route path="calendar" element={<CalendarPage />} />
              <Route
                path="settings"
                element={
                  <SettingsPage
                    email={session.email}
                    hasPassword={session.hasPassword}
                    onSignOut={signOut}
                    onChangePassword={(current, next) => changePassword(client, session.email, current, next)}
                    onDeleteAccount={removeAccount}
                  />
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ToastHost>
    </RepositoryContext>
  );
}
