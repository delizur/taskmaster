import { useMemo } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import type { SupabaseClient } from '@supabase/supabase-js';
import { LoginPage } from './auth/LoginPage';
import { useSession } from './auth/useSession';
import { Layout } from './components/Layout';
import { AppLoading } from './components/LoadState';
import { CalendarPage } from './pages/CalendarPage';
import { ChoresPage } from './pages/ChoresPage';
import { HomePage } from './pages/HomePage';
import { SettingsPage } from './pages/SettingsPage';
import { RepositoryContext } from './storage/RepositoryContext';
import { SupabaseRepository } from './storage/SupabaseRepository';
import { ToastHost } from './toast/ToastHost';

export function App({ client }: { client: SupabaseClient }) {
  const session = useSession(client);
  const repository = useMemo(() => new SupabaseRepository(client), [client]);

  if (session === undefined) return <AppLoading />;
  if (session === null) return <LoginPage client={client} />;
  const signOut = () => void client.auth.signOut({ scope: 'local' });

  return (
    <RepositoryContext value={repository}>
      <ToastHost>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<HomePage />} />
              <Route path="chores" element={<ChoresPage />} />
              <Route path="chores/:categoryId" element={<ChoresPage />} />
              <Route path="calendar" element={<CalendarPage />} />
              <Route path="settings" element={<SettingsPage email={session.user.email ?? ''} onSignOut={signOut} />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ToastHost>
    </RepositoryContext>
  );
}
