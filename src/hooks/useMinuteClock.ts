import { useEffect, useState } from 'react';

/**
 * The time now (ms), as of the first render and then every minute while `running`, e.g. so
 * items leave Bought today 12 hours after they were ticked off without a reload.
 */
export function useMinuteClock(running: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, [running]);
  return now;
}
