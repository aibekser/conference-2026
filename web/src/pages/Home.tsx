// "My day": status card, the day's timeline, and the section list with live seats.

import { useEffect, useMemo, useRef, useState } from 'react';
import type { GuestState, Program, Section, Stat } from '../lib/api';
import { roleLabel } from '../lib/messages';
import { firstName, GRACE_MS, guestStore, hhmm } from '../lib/util';
import SectionSheet from '../components/SectionSheet';
import { Button, Card, Hero, Icon, Seats } from '../components/ui';

type Props = {
  guest: GuestState;
  program: Program;
  stats: Map<string, Stat>;
  now: number;
  refresh: () => Promise<void>;
  onSwitchGuest: () => void;
};

export default function Home({ guest, program, stats, now, refresh, onSwitchGuest }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const sectionsRef = useRef<HTMLLIElement>(null);

  const byId = useMemo(() => new Map(program.sections.map((s) => [s.id, s])), [program]);
  const free = (s: Section) => s.capacity - (stats.get(s.id)?.taken ?? 0);
  const reg = guest.registration;
  const current = reg ? byId.get(reg.section_id) : undefined;
  const open = openId ? byId.get(openId) : undefined;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const themes = useMemo(() => {
    const groups = new Map<number, Section[]>();
    for (const s of program.sections) groups.set(s.theme_no, [...(groups.get(s.theme_no) ?? []), s]);
    return [...groups.entries()].sort(([a], [b]) => (a || 99) - (b || 99));
  }, [program]);

  const events = [...program.events].sort((a, b) => a.starts_at.localeCompare(b.starts_at) || a.sort - b.sort);
  const slot = events.find((e) => e.is_sections_slot);
  const slotStarted = slot ? now >= Date.parse(slot.starts_at) : false;

  const scrollToSections = () => sectionsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="min-h-dvh bg-ivory pb-16">
      <Hero>
        <h1 className="font-display text-[26px] font-bold leading-tight">Сәлеметсіз бе, {firstName(guest.full_name)}!</h1>
      </Hero>

      <main className="relative mx-auto -mt-3 max-w-md px-4">
        <StatusCard
          guest={guest}
          current={current}
          slotStarted={slotStarted}
          onChoose={scrollToSections}
          onOpen={() => current && setOpenId(current.id)}
          role={guest.role ? byId.get(guest.role_section_id ?? '') : undefined}
        />

        <h2 className="mt-10 font-display text-lg font-semibold text-ink">Күн бағдарламасы</h2>
        {/* Timeline: a gold rail with a dot per event. */}
        <ol className="relative mt-4 space-y-3 before:absolute before:bottom-3 before:left-[7px] before:top-3 before:w-px before:bg-gradient-to-b before:from-gold-400 before:to-gold-200">
          {events.map((e) =>
            e.is_sections_slot ? (
              <li key={e.id} ref={sectionsRef} className="relative scroll-mt-4 pl-7">
                <Dot strong />
                <div className="hero-ground overflow-hidden rounded-3xl p-5 text-white">
                  <p className="text-sm font-semibold text-gold-300 tabular-nums">
                    {hhmm(e.starts_at)}–{hhmm(e.ends_at)}
                  </p>
                  <p className="mt-1 font-display text-lg font-semibold">Секциялық отырыстар</p>
                  <p className="mt-1 text-sm text-white/80">Бір секцияны таңдап, алдын ала тіркеліңіз. Орын саны шектеулі.</p>
                </div>
                <div className="mt-3 space-y-6">
                  {themes.map(([no, list]) => (
                    <section key={no}>
                      <h3 className="px-1 pt-2 text-sm leading-snug text-muted">
                        {no ? <span className="mr-1 font-display font-semibold text-gold-700">{no}-секция</span> : null}
                        {list[0].theme_title}
                      </h3>
                      <div className="mt-2.5 space-y-2.5">
                        {list.map((s) => (
                          <SectionCard
                            key={s.id}
                            section={s}
                            free={free(s)}
                            talks={program.talks.filter((t) => t.section_id === s.id).length}
                            mine={reg?.section_id === s.id}
                            onClick={() => setOpenId(s.id)}
                          />
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
              </li>
            ) : (
              <li key={e.id} className="relative pl-7">
                <Dot />
                <div className="rounded-3xl bg-white p-4 ring-1 ring-line">
                  <p className="text-sm font-semibold text-gold-700 tabular-nums">
                    {hhmm(e.starts_at)}–{hhmm(e.ends_at)}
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
            ),
          )}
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

      {open && (
        <SectionSheet
          section={open}
          talks={program.talks.filter((t) => t.section_id === open.id)}
          free={free(open)}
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
          className="sheet-in fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-ink px-5 py-4 font-medium text-white shadow-xl"
        >
          <span className="foil-bg flex size-7 shrink-0 items-center justify-center rounded-full text-ink">
            <Icon name="check" className="size-4" />
          </span>
          {toast}
        </div>
      )}
    </div>
  );
}

function Dot({ strong = false }: { strong?: boolean }) {
  return (
    <span
      aria-hidden
      className={`absolute left-0 top-5 size-[15px] rounded-full ring-4 ring-ivory ${strong ? 'foil-bg' : 'bg-gold-300'}`}
    />
  );
}

function StatusCard({
  guest,
  current,
  role,
  slotStarted,
  onChoose,
  onOpen,
}: {
  guest: GuestState;
  current: Section | undefined;
  role: Section | undefined;
  slotStarted: boolean;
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
          {role.id} секция · {role.room}
        </p>
        <p className="mt-1 text-muted tabular-nums">
          {hhmm(role.starts_at)}–{hhmm(role.ends_at)}
        </p>
        <p className="mt-3 text-sm text-muted">Сіз секцияда жұмыс істейсіз, тіркелудің қажеті жоқ.</p>
      </Card>
    );
  }

  const reg = guest.registration;
  if (reg && current) {
    const where = (
      <p className="mt-3 font-display text-xl font-semibold leading-snug text-ink">
        {current.id === 'online' ? 'Онлайн секция' : `${current.id} секция`} · {current.room}
      </p>
    );
    if (reg.state === 'checked_in') {
      return (
        <Card className="sheet-in">
          <Badge tone="green" icon="check">
            Сіз секциядасыз
          </Badge>
          {where}
        </Card>
      );
    }
    if (reg.state === 'missed') {
      return (
        <Card className="sheet-in">
          <Badge tone="amber" icon="clock">
            Орныңыз босатылды
          </Badge>
          {where}
          <p className="mt-2 text-sm text-muted">
            Секция басталғаннан кейін {GRACE_MS / 60000} минут ішінде келмедіңіз. Бос орын болса, бөлме есігіндегі
            QR-кодты сканерлеп кіре аласыз.
          </p>
        </Card>
      );
    }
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
        <ul className="mt-4 space-y-2 text-sm text-muted">
          <li className="flex gap-2.5">
            <Icon name="scan" className="mt-0.5 size-4 shrink-0 text-gold-700" />
            Бөлмеге кіргенде есіктегі QR-кодты сканерлеңіз.
          </li>
          <li className="flex gap-2.5">
            <Icon name="clock" className="mt-0.5 size-4 shrink-0 text-gold-700" />
            Орныңыз секция басталғаннан кейін {GRACE_MS / 60000} минут сақталады.
          </li>
        </ul>
        <Button variant="secondary" className="mt-5 w-full" onClick={onOpen}>
          Толығырақ / өзгерту
        </Button>
      </Card>
    );
  }

  if (slotStarted) {
    return (
      <Card className="sheet-in">
        <p className="font-display font-semibold text-ink">Онлайн тіркеу жабылды</p>
        <p className="mt-1.5 text-muted">
          Бос орын болса, бөлме есігіндегі QR-кодты сканерлеп кіре аласыз. Постерлік сессия (Спорт зал) барлығына ашық.
        </p>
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

function SectionCard({
  section,
  free,
  talks,
  mine,
  onClick,
}: {
  section: Section;
  free: number;
  talks: number;
  mine: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`tap tap-card block w-full cursor-pointer rounded-3xl bg-white p-4 text-left ring-1 ${
        mine ? 'ring-2 ring-gold-400' : 'ring-line hover:ring-gold-300'
      } ${section.is_cancelled ? 'opacity-60' : ''}`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="font-display font-semibold text-ink">
          {section.id === 'online' ? 'Онлайн' : section.id} <span className="font-sans font-medium text-muted">· {section.room}</span>
        </p>
        {mine ? (
          <span className="foil-bg rounded-full px-2.5 py-0.5 text-xs font-bold text-ink">Сіздің секция</span>
        ) : section.is_cancelled ? (
          <span className="text-xs font-semibold text-red-700">Өтпейді</span>
        ) : (
          <Icon name="right" className="size-5 text-muted/60" />
        )}
      </div>
      {section.moderator && <p className="mt-1 text-sm text-muted">Модератор: {section.moderator}</p>}
      <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
        <Icon name="mic" className="size-3.5" />
        {talks ? `${talks} баяндамашы` : 'Баяндамалар кейін жарияланады'}
      </p>
      <div className="mt-3">
        <Seats free={free} capacity={section.capacity} />
      </div>
    </button>
  );
}
