// "My day": status card and the day's timeline. Choosing a section lives on its own page (/sections).

import type { GuestState, Program, Section, Stat } from '../lib/api';
import { roleLabel } from '../lib/messages';
import { firstName, GRACE_MS, guestStore, hhmm, navigate } from '../lib/util';
import BottomNav from '../components/BottomNav';
import { freeSeats, useSectionSheet } from '../components/useSectionSheet';
import { Button, Card, Hero, Icon } from '../components/ui';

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
          onChoose={goSections}
          onOpen={() => current && openSection(current.id)}
          role={guest.role ? byId.get(guest.role_section_id ?? '') : undefined}
        />

        <h2 className="mt-10 font-display text-lg font-semibold text-ink">Күн бағдарламасы</h2>
        {/* Timeline: a gold rail with a dot per event. */}
        <ol className="relative mt-4 space-y-3 before:absolute before:bottom-3 before:left-[7px] before:top-3 before:w-px before:bg-gradient-to-b before:from-gold-400 before:to-gold-200">
          {events.map((e) =>
            e.is_sections_slot ? (
              <li key={e.id} className="relative pl-7">
                <Dot strong />
                {/* The whole section slot is one row here; the list itself is on /sections. */}
                <button
                  onClick={goSections}
                  className="tap tap-card hero-ground block w-full cursor-pointer overflow-hidden rounded-3xl p-5 text-left text-white"
                >
                  <p className="text-sm font-semibold text-gold-300 tabular-nums">
                    {hhmm(e.starts_at)}–{hhmm(e.ends_at)}
                  </p>
                  <span className="mt-1 flex items-center justify-between gap-3">
                    <span className="font-display text-lg font-semibold">Секциялық отырыстар</span>
                    <Icon name="right" className="size-6 shrink-0 text-gold-300" />
                  </span>
                  <span className="mt-1 block text-sm text-white/80">
                    {open.length} секция · <span className="font-semibold text-leaf-400">{freeTotal} бос орын</span>
                  </span>
                </button>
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

      <BottomNav path="/" />
      {ui}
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
