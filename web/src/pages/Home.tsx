// "My day": status card and the day's timeline. Choosing a section lives on its own page (/sections).

import { useEffect, useRef } from 'react';
import type { GuestState, Program, Section, Stat } from '../lib/api';
import { countdown, phaseOf, type Phase } from '../lib/clock';
import { roleLabel } from '../lib/messages';
import { firstName, guestStore, hhmm, navigate, sectionName } from '../lib/util';
import BottomNav from '../components/BottomNav';
import { freeSeats, useSectionSheet } from '../components/useSectionSheet';
import { Button, Card, Hero, Icon, LiveBadge } from '../components/ui';

type Props = {
  guest: GuestState;
  program: Program;
  stats: Map<string, Stat>;
  now: number;
  refresh: () => Promise<void>;
  onSwitchGuest: () => void;
};

export default function Home({ guest, program, stats, now, refresh, onSwitchGuest }: Props) {
  const { openSection, ui, current, byId } = useSectionSheet({ guest, program, stats, now, refresh });

  const events = [...program.events].sort((a, b) => a.starts_at.localeCompare(b.starts_at) || a.sort - b.sort);
  const slot = events.find((e) => e.is_sections_slot);
  const slotStarted = slot ? now >= Date.parse(slot.starts_at) : false;
  const open = program.sections.filter((s) => !s.is_cancelled);
  const freeTotal = open.reduce((n, s) => n + Math.max(0, freeSeats(s, stats)), 0);
  const goSections = () => navigate('/sections');

  // "Now / next / past" marks appear once the day is under way (or 2 hours before the first event).
  const dayStarted = events.length > 0 && now >= Date.parse(events[0].starts_at) - 2 * 3600_000;
  const phases = new Map(events.map((e) => [e.id, phaseOf(e.starts_at, e.ends_at, now)]));
  const nextId = dayStarted ? events.find((e) => phases.get(e.id) === 'future')?.id : undefined;
  const focusId = events.find((e) => phases.get(e.id) === 'now')?.id ?? nextId;

  // On the first open of the day, bring the current (or next) event into view.
  const focusRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (!dayStarted || scrolledToNow || !focusRef.current) return;
    scrolledToNow = true;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    focusRef.current.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  }, [dayStarted]);

  const mark = (id: number) => {
    const phase = phases.get(id)!;
    return {
      phase: dayStarted ? phase : ('future' as Phase),
      isNext: id === nextId,
      ref: id === focusId ? focusRef : undefined,
    };
  };

  return (
    <div className="min-h-dvh bg-ivory pb-28">
      <Hero>
        <h1 className="font-display text-[26px] font-bold leading-tight">Сәлеметсіз бе, {firstName(guest.full_name)}!</h1>
      </Hero>

      <main className="relative mx-auto -mt-3 max-w-md px-4">
        <StatusCard
          guest={guest}
          current={current}
          slotStarted={slotStarted}
          now={now}
          onChoose={goSections}
          onOpen={() => current && openSection(current.id)}
          role={guest.role ? byId.get(guest.role_section_id ?? '') : undefined}
        />

        <h2 className="mt-10 font-display text-lg font-semibold text-ink">Күн бағдарламасы</h2>
        {/* Timeline: a gold rail with a dot per event. */}
        <ol className="relative mt-4 space-y-3 before:absolute before:bottom-3 before:left-[7px] before:top-3 before:w-px before:bg-gradient-to-b before:from-gold-400 before:to-gold-200">
          {events.map((e) => {
            const { phase, isNext, ref } = mark(e.id);
            const faded = phase === 'past' ? 'opacity-55' : '';
            return e.is_sections_slot ? (
              <li key={e.id} ref={ref} className="relative pl-7">
                <Dot strong phase={phase} />
                {/* The whole section slot is one row here; the list itself is on /sections. */}
                <button
                  onClick={goSections}
                  aria-current={phase === 'now' ? 'time' : undefined}
                  className={`tap tap-card hero-ground block w-full cursor-pointer overflow-hidden rounded-3xl p-5 text-left text-white ${faded} ${
                    phase === 'now' ? 'ring-2 ring-leaf-400' : ''
                  }`}
                >
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-gold-300 tabular-nums">
                    {hhmm(e.starts_at)}–{hhmm(e.ends_at)}
                    {phase === 'now' && <LiveBadge dark />}
                    {isNext && <NextLabel start={e.starts_at} now={now} dark />}
                  </p>
                  <span className="mt-1 flex items-center justify-between gap-3">
                    <span className="font-display text-lg font-semibold">Секциялық отырыстар</span>
                    <Icon name="right" className="size-6 shrink-0 text-gold-300" />
                  </span>
                  <span className="mt-1 block text-sm text-white/80">
                    {open.length} таңдау · <span className="font-semibold text-leaf-400">{freeTotal} бос орын</span>
                  </span>
                </button>
              </li>
            ) : (
              <li key={e.id} ref={ref} className="relative pl-7" aria-current={phase === 'now' ? 'time' : undefined}>
                <Dot phase={phase} />
                <div className={`rounded-3xl bg-white p-4 ${faded} ${phase === 'now' ? 'ring-2 ring-leaf-500' : 'ring-1 ring-line'}`}>
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-gold-700 tabular-nums">
                    {hhmm(e.starts_at)}–{hhmm(e.ends_at)}
                    {phase === 'now' && <LiveBadge />}
                    {isNext && <NextLabel start={e.starts_at} now={now} />}
                  </p>
                  <p className="mt-0.5 font-semibold text-ink">{e.title}</p>
                  {e.place && (
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                      <Icon name="pin" className="size-4 shrink-0" />
                      {e.place}
                    </p>
                  )}
                  {e.details && <p className="mt-1 text-sm text-muted">{e.details}</p>}
                </div>
              </li>
            );
          })}
        </ol>

        <button
          onClick={() => {
            guestStore.clear();
            onSwitchGuest();
          }}
          className="mt-10 min-h-12 w-full cursor-pointer text-center text-sm text-muted underline decoration-line underline-offset-4 hover:text-ink"
        >
          Сіз {guest.full_name} емессіз бе? Басқа адам ретінде кіру
        </button>
      </main>

      <BottomNav path="/" />
      {ui}
    </div>
  );
}

let scrolledToNow = false; // once per page load, not on every return to this tab

function Dot({ strong = false, phase }: { strong?: boolean; phase: Phase }) {
  const look = phase === 'now' ? 'live-dot bg-leaf-500 text-leaf-500' : phase === 'past' ? 'bg-line' : strong ? 'foil-bg' : 'bg-gold-300';
  return <span aria-hidden className={`absolute left-0 top-5 size-[15px] rounded-full ring-4 ring-ivory ${look}`} />;
}

function NextLabel({ start, now, dark = false }: { start: string; now: number; dark?: boolean }) {
  const cd = countdown(start, now);
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${dark ? 'bg-white/15 text-white' : 'bg-gold-200 text-gold-700'}`}>
      Келесі{cd ? ` · ${cd} кейін` : ''}
    </span>
  );
}

function StatusCard({
  guest,
  current,
  role,
  slotStarted,
  now,
  onChoose,
  onOpen,
}: {
  guest: GuestState;
  current: Section | undefined;
  role: Section | undefined;
  slotStarted: boolean;
  now: number;
  onChoose: () => void;
  onOpen: () => void;
}) {
  if (guest.role && role) {
    return (
      <Card className="sheet-in">
        <Badge tone="bronze" icon="mic">
          {roleLabel[guest.role]}
        </Badge>
        <p className="mt-3 font-display text-xl font-semibold text-ink">
          {sectionName(role.id)} · {role.room}
        </p>
        <p className="mt-1 text-muted tabular-nums">
          {hhmm(role.starts_at)}–{hhmm(role.ends_at)}
        </p>
        <SlotState section={role} now={now} />
        <p className="mt-3 text-sm text-muted">Сіз секцияда жұмыс істейсіз, тіркелудің қажеті жоқ.</p>
      </Card>
    );
  }

  const reg = guest.registration;
  if (reg && current) {
    const where = (
      <p className="mt-3 font-display text-xl font-semibold leading-snug text-ink">
        {sectionName(current.id)} · {current.room}
      </p>
    );
    return (
      <Card className="sheet-in">
        <Badge tone="gold" icon="check">
          Сіз тіркелдіңіз
        </Badge>
        {where}
        <p className="mt-1 text-muted">
          <span className="tabular-nums">
            {hhmm(current.starts_at)}–{hhmm(current.ends_at)}
          </span>
          {current.moderator ? ` · Модератор: ${current.moderator}` : ''}
        </p>
        <SlotState section={current} now={now} />
        {!slotStarted && (
          <>
            <p className="mt-4 flex gap-2.5 text-sm text-muted">
              <Icon name="clock" className="mt-0.5 size-4 shrink-0 text-gold-700" />
              Секцияны {hhmm(current.starts_at)}-ға дейін ауыстыруға немесе тіркеуден бас тартуға болады.
            </p>
            <Button variant="secondary" className="mt-5 w-full" onClick={onOpen}>
              Толығырақ / өзгерту
            </Button>
          </>
        )}
      </Card>
    );
  }

  if (slotStarted) {
    return (
      <Card className="sheet-in">
        <p className="font-display font-semibold text-ink">Секцияға тіркеу жабылды</p>
      </Card>
    );
  }
  return (
    <Card className="sheet-in">
      <p className="font-display text-lg font-semibold text-ink">Сіз әлі секция таңдамадыңыз</p>
      <p className="mt-1.5 text-muted">11:30–12:30 секциялық отырыстардың біріне тіркеліңіз.</p>
      <Button className="mt-5 w-full" onClick={onChoose}>
        Секция таңдау
      </Button>
    </Card>
  );
}

const badgeTones = {
  gold: 'bg-gold-200/70 text-gold-700',
  green: 'bg-leaf-50 text-leaf-700',
  amber: 'bg-amber-50 text-amber-800',
  bronze: 'bg-bronze-900/6 text-bronze-800',
};

function Badge({ tone, icon, children }: { tone: keyof typeof badgeTones; icon: 'check' | 'clock' | 'mic'; children: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${badgeTones[tone]}`}>
      <Icon name={icon} className="size-4" />
      {children}
    </span>
  );
}

/** Under the guest's own section: "Қазір өтіп жатыр" while it runs, "Басталуына 25 мин" shortly before. */
function SlotState({ section, now }: { section: Section; now: number }) {
  const phase = phaseOf(section.starts_at, section.ends_at, now);
  if (phase === 'now') {
    return (
      <p className="mt-3">
        <LiveBadge label="Қазір өтіп жатыр" />
      </p>
    );
  }
  const cd = phase === 'future' ? countdown(section.starts_at, now) : null;
  if (!cd) return null;
  return (
    <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-gold-700">
      <Icon name="clock" className="size-4 shrink-0" />
      Басталуына {cd}
    </p>
  );
}
