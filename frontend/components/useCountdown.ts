'use client';

import { useEffect, useState } from 'react';

/** Whole seconds until a server timestamp. */
export function useCountdown(target: number | null, clockOffset: number) {
  const left = () => (target === null ? 0 : Math.max(0, Math.ceil((target - Date.now() - clockOffset) / 1000)));
  const [seconds, setSeconds] = useState(left);
  useEffect(() => {
    setSeconds(left());
    const timer = setInterval(() => setSeconds(left()), 250);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, clockOffset]);
  return seconds;
}
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
