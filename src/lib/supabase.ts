import { createClient, type SupabaseClient } from '@supabase/supabase-js';
// notes which email link the app was opened from, before Supabase reads (and clears) it
import '../auth/authLink';

const url = import.meta.env.VITE_SUPABASE_URL;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

/**
 * Fails straight away while the device is offline. Supabase tries a failed read three more
 * times over 7 seconds, which only keeps the "couldn't load" card waiting when there's no
 * connection at all (e.g. opening the installed app in airplane mode). Marked as an abort,
 * which Supabase never retries; the error is the browser's usual "Failed to fetch".
 * Pages load again by themselves when the device is back online (see useLiveData).
 */
const fetchUnlessOffline: typeof fetch = (input, init) => {
  if (navigator.onLine === false) {
    return Promise.reject(Object.assign(new TypeError('Failed to fetch'), { code: 'ABORT_ERR' }));
  }
  return fetch(input, init);
};

/** Null until .env.local has the Supabase URL and publishable key; see README. */
export const supabase: SupabaseClient | null =
  url && publishableKey ? createClient(url, publishableKey, { global: { fetch: fetchUnlessOffline } }) : null;
