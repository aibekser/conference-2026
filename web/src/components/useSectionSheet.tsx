// The section bottom sheet and the toast it leaves behind, shared by "My day" and "Sections".

import { useEffect, useMemo, useState } from 'react';
import type { GuestState, Program, Section, Stat } from '../lib/api';
import SectionSheet from './SectionSheet';
import { Icon } from './ui';

export const freeSeats = (s: Section, stats: Map<string, Stat>) => s.capacity - (stats.get(s.id)?.taken ?? 0);

type Args = {
  guest: GuestState;
  program: Program;
  stats: Map<string, Stat>;
  now: number;
  refresh: () => Promise<void>;
};

export function useSectionSheet({ guest, program, stats, now, refresh }: Args) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  const byId = useMemo(() => new Map(program.sections.map((s) => [s.id, s])), [program]);
  const reg = guest.registration;
  const current = reg ? byId.get(reg.section_id) : undefined;
  const open = openId ? byId.get(openId) : undefined;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const ui = (
    <>
      {open && (
        <SectionSheet
          section={open}
          talks={program.talks.filter((t) => t.section_id === open.id)}
          free={freeSeats(open, stats)}
          guest={guest}
          current={current}
          now={now}
          onClose={() => setOpenId(null)}
          onChanged={async (msg) => {
            setOpenId(null);
            setToast(msg);
            await refresh();
          }}
        />
      )}
      {toast && (
        <div
          role="status"
          className="sheet-in fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-ink px-5 py-4 font-medium text-white shadow-xl"
        >
          <span className="foil-bg flex size-7 shrink-0 items-center justify-center rounded-full text-ink">
            <Icon name="check" className="size-4" />
          </span>
          {toast}
        </div>
      )}
    </>
  );

  return { openSection: setOpenId, ui, current, byId };
}
