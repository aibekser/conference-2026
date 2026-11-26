// Routes:  /          → identify (first visit) or "My day"
//          /d/<token> → door check-in (identifies first if needed, then checks in)

import { useCallback, useEffect, useState } from 'react';
import { useGuest, useNow, useProgram, useStats } from './lib/hooks';
import Identify from './pages/Identify';
import Home from './pages/Home';
import Door from './pages/Door';
import { Spinner } from './components/ui';

function usePath() {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const on = () => setPath(location.pathname);
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  return path;
}

export default function App() {
  const path = usePath();
  const { guest, refresh: refreshGuest, setGuest } = useGuest();
  const { program, error } = useProgram();
  const { stats, refresh: refreshStats } = useStats();
  const now = useNow();

  const refreshAll = useCallback(async () => {
    await Promise.all([refreshGuest(), refreshStats()]);
  }, [refreshGuest, refreshStats]);
  const forget = useCallback(() => setGuest(null), [setGuest]);

  const doorToken = path.match(/^\/d\/([\w-]+)/)?.[1];

  if (guest === undefined) return <Spinner />;
  if (guest === null) return <Identify onDone={refreshGuest} />;

  if (doorToken) {
    return (
      <Door
        token={doorToken}
        guest={guest}
        program={program}
        stats={stats}
        now={now}
        onChanged={refreshAll}
        onUnknownGuest={forget}
      />
    );
  }

  if (!program) {
    return error ? (
      <Spinner label="Бағдарлама жүктелмеді. Интернетті тексеріп, бетті жаңартыңыз." />
    ) : (
      <Spinner />
    );
  }
  return <Home guest={guest} program={program} stats={stats} now={now} refresh={refreshAll} onSwitchGuest={forget} />;
}
