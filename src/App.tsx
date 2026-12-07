import { useMemo } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import type { SupabaseClient } from '@supabase/supabase-js';
import { LoginPage } from './auth/LoginPage';
import { useSession } from './auth/useSession';
import { Layout } from './components/Layout';
import { CalendarPage } from './pages/CalendarPage';
import { ChoresPage } from './pages/ChoresPage';
import { HomePage } from './pages/HomePage';
import { RepositoryContext } from './storage/RepositoryContext';
import { SupabaseRepository } from './storage/SupabaseRepository';
import { ToastHost } from './toast/ToastHost';

export function App({ client }: { client: SupabaseClient }) {
  const session = useSession(client);
  const repository = useMemo(() => new SupabaseRepository(client), [client]);

  if (session === undefined) return <p className="centered muted">Loading…</p>;
  if (session === null) return <LoginPage client={client} />;

  return (
    <RepositoryContext value={repository}>
      <ToastHost>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout onSignOut={() => void client.auth.signOut({ scope: 'local' })} />}>
              <Route index element={<HomePage />} />
              <Route path="chores" element={<ChoresPage />} />
              <Route path="chores/:categoryId" element={<ChoresPage />} />
              <Route path="calendar" element={<CalendarPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ToastHost>
    </RepositoryContext>
  );
}
