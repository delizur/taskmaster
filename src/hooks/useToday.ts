import { useEffect, useState } from 'react';
import { startOfTomorrow } from 'date-fns';
import { todayString } from '../domain/dates';
import type { DateString } from '../domain/types';

/**
 * Today's date, updated at midnight and whenever the app comes back into view,
 * so urgency colors stay right in an app left open overnight.
 */
export function useToday(): DateString {
  const [today, setToday] = useState(todayString);

  useEffect(() => {
    let timer: number;
    const refresh = () => setToday(todayString());

    const scheduleMidnight = () => {
      // a second past midnight, to be safely in the new day
      const delay = startOfTomorrow().getTime() - Date.now() + 1000;
      timer = window.setTimeout(() => {
        refresh();
        scheduleMidnight();
      }, delay);
    };

    // timers are paused while a phone sleeps, so also check on wake
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };

    scheduleMidnight();
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return today;
}
