import { useCallback, useEffect, useState } from 'react';
import { api, type GuestState, type Program, type Stat } from './api';
import { guestStore } from './util';

// The program barely changes: load once per page view, refresh every 5 minutes.
export function useProgram() {
  const [program, setProgram] = useState<Program | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    const load = () =>
      api.program().then(
        (p) => alive && (setProgram(p), setError(false)),
        () => alive && setError(true),
      );
    load();
    const t = setInterval(load, 5 * 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  return { program, error };
}

// Seat counters. Polled every 15 s while the tab is visible.
// (Realtime subscriptions would need the browser to read registrations, which RLS forbids.)
export function useStats() {
  const [stats, setStats] = useState<Map<string, Stat>>(new Map());
  const refresh = useCallback(async () => {
    try {
      const rows = await api.stats();
      setStats(new Map(rows.map((r) => [r.section_id, r])));
    } catch {
      /* keep the last numbers; next poll will retry */
    }
  }, []);
  useEffect(() => {
    refresh();
    const t = setInterval(() => document.visibilityState === 'visible' && refresh(), 15_000);
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refresh]);
  return { stats, refresh };
}

// The current guest. `null` = nobody identified on this phone (or the stored id no longer exists).
export function useGuest() {
  const [guest, setGuest] = useState<GuestState | null | undefined>(undefined); // undefined = loading
  const refresh = useCallback(async () => {
    const id = guestStore.get();
    if (!id) return setGuest(null);
    try {
      const g = await api.guestState(id);
      if (!g) guestStore.clear(); // e.g. a test walk-in removed by the reset script
      setGuest(g);
    } catch {
      setGuest((prev) => prev ?? null);
    }
  }, []);
  useEffect(() => {
    refresh();
  }, [refresh]);
  return { guest, refresh, setGuest };
}

// Re-render every 30 s so time-based states (closed, missed) update by themselves.
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
