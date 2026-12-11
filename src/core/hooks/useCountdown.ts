import { useCallback, useEffect, useState } from "react";

/** Seconds left on a resend cooldown, and a starter. */
export function useCountdown(): [number, (seconds: number) => void] {
  const [left, setLeft] = useState(0);

  useEffect(() => {
    if (left <= 0) return;
    const timer = setInterval(() => setLeft((prev) => (prev <= 1 ? 0 : prev - 1)), 1000);
    return () => clearInterval(timer);
  }, [left]);

  return [left, useCallback((seconds: number) => setLeft(seconds), [])];
}
