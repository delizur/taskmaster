/** Shown when .env.local is missing the Supabase settings. */
export function SetupNeeded() {
  return (
    <main className="centered">
      <h1>Almost there</h1>
      <p>
        Taskmaster needs your Supabase project details. Copy <code>.env.example</code> to{' '}
        <code>.env.local</code>, fill in the URL and publishable key, then restart{' '}
        <code>npm run dev</code>.
      </p>
    </main>
  );
}
