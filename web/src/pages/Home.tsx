// "My day": status card, the day's timeline, and the section list with live seats.

import { useEffect, useMemo, useRef, useState } from 'react';
import type { GuestState, Program, Section, Stat } from '../lib/api';
import { roleLabel } from '../lib/messages';
import { firstName, GRACE_MS, guestStore, hhmm } from '../lib/util';
import SectionSheet from '../components/SectionSheet';
import { Button, Card, Header, Seats } from '../components/ui';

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
    <div className="min-h-dvh bg-slate-50 pb-16">
      <Header />
      <main className="mx-auto max-w-md px-4 py-5">
        <h1 className="text-2xl font-bold text-slate-900">Сәлеметсіз бе, {firstName(guest.full_name)}!</h1>

        <StatusCard
          guest={guest}
          current={current}
          slotStarted={slotStarted}
          onChoose={scrollToSections}
          onOpen={() => current && setOpenId(current.id)}
          role={guest.role ? byId.get(guest.role_section_id ?? '') : undefined}
        />

        <h2 className="mt-8 text-lg font-bold text-slate-900">Күн бағдарламасы</h2>
        <ol className="mt-3 space-y-2">
          {events.map((e) =>
            e.is_sections_slot ? (
              <li key={e.id} ref={sectionsRef} className="scroll-mt-4">
                <div className="rounded-2xl bg-sky-900 p-4 text-white">
                  <p className="text-sm font-semibold text-sky-200 tabular-nums">
                    {hhmm(e.starts_at)}–{hhmm(e.ends_at)}
                  </p>
                  <p className="text-lg font-bold">Секциялық отырыстар</p>
                  <p className="text-sm text-sky-100">
                    Алдын ала тіркелу қажет: бір секцияны таңдаңыз. Орын саны шектеулі.
                  </p>
                </div>
                <div className="mt-2 space-y-5">
                  {themes.map(([no, list]) => (
                    <section key={no}>
                      <h3 className="px-1 pt-2 text-sm font-semibold text-slate-700">
                        {no ? `${no}-секция: ` : ''}
                        <span className="font-normal">{list[0].theme_title}</span>
                      </h3>
                      <div className="mt-2 space-y-2">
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
              <li key={e.id} className="flex gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                <p className="w-24 shrink-0 text-sm font-semibold text-slate-500 tabular-nums">
                  {hhmm(e.starts_at)}–{hhmm(e.ends_at)}
                </p>
                <div>
                  <p className="font-semibold text-slate-900">{e.title}</p>
                  {e.place && <p className="text-sm text-slate-600">{e.place}</p>}
                  {e.details && <p className="mt-1 text-sm text-slate-500">{e.details}</p>}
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
          className="mt-8 w-full py-3 text-center text-sm text-slate-500 underline"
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
          className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 mx-auto max-w-md rounded-2xl bg-slate-900 px-5 py-4 font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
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
      <Card className="mt-4 border-l-4 border-l-sky-700">
        <p className="font-semibold text-slate-900">
          Сіз {role.id} секциясының {roleLabel[guest.role]}
        </p>
        <p className="mt-1 text-slate-600">
          Бөлме: <span className="font-semibold">{role.room}</span> · {hhmm(role.starts_at)}–{hhmm(role.ends_at)}
        </p>
        <p className="mt-2 text-sm text-slate-500">Тіркелудің қажеті жоқ.</p>
      </Card>
    );
  }

  const reg = guest.registration;
  if (reg && current) {
    const where = (
      <p className="mt-1 text-xl font-bold text-slate-900">
        {current.id === 'online' ? 'Онлайн секция' : `${current.id} секция`} · {current.room}
      </p>
    );
    if (reg.state === 'checked_in') {
      return (
        <Card className="mt-4 border-l-4 border-l-emerald-600">
          <p className="font-semibold text-emerald-700">Сіз секциядасыз ✓</p>
          {where}
        </Card>
      );
    }
    if (reg.state === 'missed') {
      return (
        <Card className="mt-4 border-l-4 border-l-amber-500">
          <p className="font-semibold text-amber-700">Орныңыз босатылды</p>
          {where}
          <p className="mt-2 text-sm text-slate-600">
            Секция басталғаннан кейін {GRACE_MS / 60000} минут ішінде келмедіңіз. Бос орын болса, бөлме есігіндегі
            QR-кодты сканерлеп кіре аласыз.
          </p>
        </Card>
      );
    }
    return (
      <Card className="mt-4 border-l-4 border-l-sky-700">
        <p className="font-semibold text-sky-800">Сіз тіркелдіңіз</p>
        {where}
        <p className="text-slate-600">
          {hhmm(current.starts_at)}–{hhmm(current.ends_at)}
          {current.moderator ? ` · Модератор: ${current.moderator}` : ''}
        </p>
        <ul className="mt-3 space-y-1 text-sm text-slate-600">
          <li>• Бөлмеге кіргенде есіктегі QR-кодты сканерлеңіз.</li>
          <li>• Орныңыз секция басталғаннан кейін {GRACE_MS / 60000} минут сақталады.</li>
        </ul>
        <Button variant="secondary" className="mt-4 w-full" onClick={onOpen}>
          Толығырақ / өзгерту
        </Button>
      </Card>
    );
  }

  if (slotStarted) {
    return (
      <Card className="mt-4">
        <p className="font-semibold text-slate-900">Онлайн тіркеу жабылды</p>
        <p className="mt-1 text-slate-600">
          Бос орын болса, бөлме есігіндегі QR-кодты сканерлеп кіре аласыз. Постерлық сессия (Спорт зал) барлығына ашық.
        </p>
      </Card>
    );
  }
  return (
    <Card className="mt-4">
      <p className="font-semibold text-slate-900">Сіз әлі секция таңдамадыңыз</p>
      <p className="mt-1 text-slate-600">11:30–12:30 секциялық отырыстардың біріне тіркеліңіз.</p>
      <Button className="mt-4 w-full" onClick={onChoose}>
        Секция таңдау
      </Button>
    </Card>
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
      className={`block w-full rounded-2xl bg-white p-4 text-left ring-1 transition active:scale-[0.99] ${
        mine ? 'ring-2 ring-sky-700' : 'ring-slate-200'
      } ${section.is_cancelled ? 'opacity-60' : ''}`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="font-bold text-slate-900">
          {section.id === 'online' ? 'Онлайн' : section.id} <span className="font-semibold text-slate-500">· {section.room}</span>
        </p>
        {mine && <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-800">Сіздің секция</span>}
        {section.is_cancelled && <span className="text-xs font-semibold text-red-700">Өтпейді</span>}
      </div>
      {section.moderator && <p className="mt-1 text-sm text-slate-600">Модератор: {section.moderator}</p>}
      <p className="mt-0.5 text-sm text-slate-500">{talks ? `${talks} баяндамашы` : 'Баяндамалар кейін жарияланады'}</p>
      <div className="mt-3">
        <Seats free={free} capacity={section.capacity} />
      </div>
    </button>
  );
}
