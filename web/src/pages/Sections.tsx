// /sections: choosing a room for 11:30–12:30.
// Theme chips cut 25 rows down to ~5; "free seats only" hides full rooms; your own section is pinned on top.

import { useMemo, useState } from 'react';
import type { GuestState, Program, Section, Stat } from '../lib/api';
import { hhmm, isNumberedTheme, sectionName, themeLabel } from '../lib/util';
import BottomNav from '../components/BottomNav';
import { freeSeats, useSectionSheet } from '../components/useSectionSheet';
import { Icon } from '../components/ui';

type Props = {
  guest: GuestState;
  program: Program;
  stats: Map<string, Stat>;
  now: number;
  refresh: () => Promise<void>;
};

type Filter = 'all' | number; // theme_no; 0 = online, 9 = poster session

export default function Sections({ guest, program, stats, now, refresh }: Props) {
  const { openSection, ui, current } = useSectionSheet({ guest, program, stats, now, refresh });
  const [theme, setTheme] = useState<Filter>('all');
  const [freeOnly, setFreeOnly] = useState(false);

  const themes = useMemo(() => {
    const groups = new Map<number, Section[]>();
    for (const s of program.sections) groups.set(s.theme_no, [...(groups.get(s.theme_no) ?? []), s]);
    return [...groups.entries()].sort(([a], [b]) => (a || 99) - (b || 99));
  }, [program]);

  const slot = program.events.find((e) => e.is_sections_slot);
  const free = (s: Section) => freeSeats(s, stats);
  const keep = (s: Section) => !freeOnly || (free(s) > 0 && !s.is_cancelled);
  const shown = themes
    .filter(([no]) => theme === 'all' || theme === no)
    .map(([no, list]) => [no, list.filter(keep)] as const)
    .filter(([, list]) => list.length > 0);
  const total = shown.reduce((n, [, l]) => n + l.length, 0);

  return (
    <div className="min-h-dvh bg-ivory pb-28">
      <header className="hero-ground text-white">
        <div className="enter mx-auto max-w-md px-5 pb-5 pt-[max(1.25rem,env(safe-area-inset-top))]">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-300 tabular-nums">
            {slot ? `${hhmm(slot.starts_at)}–${hhmm(slot.ends_at)}` : '11:30–12:30'} · 28 қараша
          </p>
          <h1 className="mt-2 font-display text-[26px] font-bold leading-tight">Секциялар</h1>
          <p className="mt-1 text-sm text-white/80">Бір секцияны таңдаңыз. Орын саны шектеулі.</p>
        </div>
      </header>

      {/* Filters stay in reach while the list scrolls. The chip row scrolls sideways on narrow phones; the page never does. */}
      <div className="sticky top-0 z-20 border-b border-line bg-ivory/95 backdrop-blur">
        <div className="mx-auto max-w-md">
          <div role="group" aria-label="Бағыт бойынша сүзу" className="flex gap-2 overflow-x-auto px-4 pb-2 pt-3 [scrollbar-width:none]">
            <Chip active={theme === 'all'} onClick={() => setTheme('all')}>
              Барлығы
            </Chip>
            {themes.map(([no]) => (
              <Chip key={no} active={theme === no} onClick={() => setTheme(no)}>
                {themeLabel(no)}
              </Chip>
            ))}
          </div>
          <div className="flex items-center justify-between px-4 pb-3">
            <p className="text-sm text-muted" aria-live="polite">
              {total} таңдау
            </p>
            <button
              role="switch"
              aria-checked={freeOnly}
              onClick={() => setFreeOnly((v) => !v)}
              className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-semibold text-ink"
            >
              Тек бос орын барлар
              <span
                aria-hidden
                // shrink-0: a long label on a narrow phone must never squeeze the track (the knob would slide out)
                className={`relative block h-6 w-10 shrink-0 rounded-full transition-colors duration-150 ${freeOnly ? 'bg-leaf-700' : 'bg-bronze-900/15'}`}
              >
                {/* knob: 20px inside a 40px track, 2px margins → it travels exactly 16px */}
                <span
                  className={`absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform duration-150 ${
                    freeOnly ? 'translate-x-4' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-md px-4 pt-4">
        {current && (
          <section aria-label="Сіздің секцияңыз" className="mb-6">
            <h2 className="px-1 text-xs font-semibold uppercase tracking-[0.14em] text-gold-700">Сіздің секцияңыз</h2>
            <div className="mt-2">
              <Row section={current} free={free(current)} mine onClick={() => openSection(current.id)} />
            </div>
          </section>
        )}

        {shown.length === 0 ? (
          <p className="rounded-3xl bg-white p-6 text-center text-muted ring-1 ring-line">
            Бұл бағытта бос орын қалмады. Басқа бағытты таңдаңыз немесе сүзгіні өшіріңіз.
          </p>
        ) : (
          <div className="space-y-6">
            {shown.map(([no, list]) => (
              <section key={no}>
                <h2 className="px-1 text-sm leading-snug text-muted">
                  {isNumberedTheme(no) ? <span className="mr-1 font-display font-semibold text-gold-700">{themeLabel(no)}</span> : null}
                  {list[0].theme_title}
                </h2>
                <ul className="mt-2.5 overflow-hidden rounded-3xl bg-white ring-1 ring-line">
                  {list.map((s, i) => (
                    <li key={s.id} className={i ? 'border-t border-line' : ''}>
                      <Row section={s} free={free(s)} mine={s.id === current?.id} onClick={() => openSection(s.id)} flat />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </main>

      <BottomNav path="/sections" />
      {ui}
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`tap min-h-10 shrink-0 cursor-pointer whitespace-nowrap rounded-full px-4 text-sm font-semibold ${
        active ? 'bg-ink text-white' : 'bg-white text-ink ring-1 ring-line hover:ring-gold-400'
      }`}
    >
      {children}
    </button>
  );
}

// One compact row: number, room, seats. Moderator and talks are in the sheet it opens.
function Row({
  section,
  free,
  mine,
  onClick,
  flat = false,
}: {
  section: Section;
  free: number;
  mine?: boolean;
  onClick: () => void;
  flat?: boolean;
}) {
  const few = free <= Math.max(3, section.capacity * 0.15);
  const tone = free <= 0 ? 'text-red-700' : few ? 'text-amber-700' : 'text-leaf-700';
  const bar = free <= 0 ? 'bg-red-500' : few ? 'bg-amber-500' : 'bg-leaf-500';
  const pct = Math.min(100, ((section.capacity - free) / section.capacity) * 100);
  return (
    <button
      onClick={onClick}
      aria-label={`${sectionName(section.id)}, ${section.room}, ${
        section.is_cancelled ? 'өтпейді' : free <= 0 ? 'орын жоқ' : free + ' бос орын'
      }${mine ? ', сіздің секцияңыз' : ''}`}
      className={`flex min-h-16 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-ivory ${
        flat ? '' : 'tap tap-card rounded-3xl bg-white ring-1'
      } ${mine ? (flat ? 'bg-gold-200/40' : 'ring-2 ring-gold-400') : flat ? '' : 'ring-line'} ${
        section.is_cancelled ? 'opacity-60' : ''
      }`}
    >
      <span className="w-12 shrink-0 font-display text-lg font-semibold text-ink">
        {section.id === 'online' ? (
          <Icon name="users" className="size-5" label="Онлайн" />
        ) : section.id === 'poster' ? (
          <Icon name="grid" className="size-5" label="Постер" />
        ) : (
          section.id
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="truncate font-medium text-ink">{section.room}</span>
          {mine && <span className="foil-bg shrink-0 rounded-full px-2 py-px text-[11px] font-bold text-ink">Сіздікі</span>}
        </span>
        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-bronze-900/8">
          <span className={`block h-full rounded-full ${bar}`} style={{ width: `${pct}%` }} />
        </span>
      </span>
      <span className={`w-16 shrink-0 text-right text-sm font-semibold tabular-nums ${tone}`}>
        {section.is_cancelled ? 'Өтпейді' : free <= 0 ? 'Толды' : `${free} бос`}
      </span>
      <Icon name="right" className="size-4 shrink-0 text-muted/60" />
    </button>
  );
}
