// Routes:  /          → identify (first visit) or "My day"
//          /sections  → choosing a section (theme chips, free-seat filter)
//          /leads     → organizers' dashboard (login)

import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { useGuest, useNow, useProgram, useStats } from './lib/hooks';
import Identify from './pages/Identify';
import Home from './pages/Home';
import Sections from './pages/Sections';
import { Spinner } from './components/ui';
import { endPreview, isPreview } from './lib/clock';
import { hhmm } from './lib/util';

function usePath() {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const on = () => setPath(location.pathname);
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  return path;
}

// The leads' dashboard is a separate chunk: guests never download it.
const Leads = lazy(() => import('./pages/Leads'));

export default function App() {
  const path = usePath();
  if (path.startsWith('/leads')) {
    return (
      <Suspense fallback={<Spinner />}>
        <Leads />
      </Suspense>
    );
  }
  return <GuestApp path={path} />;
}

// "28 қараша" in Turkestan time (browsers often lack Kazakh month names).
const months = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
function dayMonth(t: number) {
  const d = new Date(t + 5 * 3600_000);
  return `${d.getUTCDate()} ${months[d.getUTCMonth()]}`;
}

// Shown only in preview mode (?now=…), so a lead never mistakes it for the real time.
function PreviewBar({ now }: { now: number }) {
  return (
    <div className="fixed inset-x-0 top-0 z-[60] flex justify-center p-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
      <p className="flex items-center gap-2 rounded-full bg-ink/90 py-1 pl-3 pr-1 text-xs font-semibold text-white shadow-lg backdrop-blur">
        Алдын ала қарау · {dayMonth(now)} {hhmm(now)}
        <button onClick={endPreview} className="cursor-pointer rounded-full bg-white/15 px-2.5 py-1 hover:bg-white/25">
          Шығу
        </button>
      </p>
    </div>
  );
}

function GuestApp({ path }: { path: string }) {
  const { guest, refresh: refreshGuest, setGuest } = useGuest();
  const { program, error } = useProgram();
  const { stats, refresh: refreshStats } = useStats();
  const now = useNow();

  const refreshAll = useCallback(async () => {
    await Promise.all([refreshGuest(), refreshStats()]);
  }, [refreshGuest, refreshStats]);
  const forget = useCallback(() => setGuest(null), [setGuest]);

  const preview = isPreview() ? <PreviewBar now={now} /> : null;

  if (guest === undefined) return <Spinner />;
  if (guest === null) return <Identify onDone={refreshGuest} />;

  if (!program) {
    return error ? (
      <Spinner label="Бағдарлама жүктелмеді. Интернетті тексеріп, бетті жаңартыңыз." />
    ) : (
      <Spinner />
    );
  }
  return (
    <>
      {preview}
      {path === '/sections' ? (
        <Sections guest={guest} program={program} stats={stats} now={now} refresh={refreshAll} />
      ) : (
        <Home guest={guest} program={program} stats={stats} now={now} refresh={refreshAll} onSwitchGuest={forget} />
      )}
    </>
  );
}
