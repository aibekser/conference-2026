// Opened by scanning the QR poster on a room door: /d/<token>.
// Full-screen green or red so the volunteer at the door can read it from a distance.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api, type CheckInCode, type GuestState, type Program, type Stat } from '../lib/api';
import { roleLabel } from '../lib/messages';
import { guestStore, hhmm, navigate } from '../lib/util';
import { Icon, Spinner, type IconName } from '../components/ui';
import { confetti } from '../lib/confetti';

type Props = {
  token: string;
  guest: GuestState;
  program: Program | null;
  stats: Map<string, Stat>;
  now: number;
  onChanged: () => void;
  onUnknownGuest: () => void;
};

export default function Door({ token, guest, program, stats, now, onChanged, onUnknownGuest }: Props) {
  const [result, setResult] = useState<{ code: CheckInCode; section_id?: string } | 'error' | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // React StrictMode runs effects twice in dev
    started.current = true;
    api.checkIn(guest.id, token).then(
      (r) => {
        if (r.code === 'not_found') {
          guestStore.clear();
          return onUnknownGuest();
        }
        setResult(r);
        if (r.code === 'checked_in') confetti(0.3);
        onChanged();
      },
      () => setResult('error'),
    );
  }, [guest.id, token, onChanged, onUnknownGuest]);

  if (!result) return <Spinner label="Тексерілуде…" />;
  if (result === 'error') {
    return (
      <Screen tone="slate" icon="alert" title="Байланыс қатесі">
        <p>Интернетті тексеріп, QR-кодты қайта сканерлеңіз.</p>
      </Screen>
    );
  }

  const section = program?.sections.find((s) => s.id === result.section_id);
  const where = section ? `${section.id === 'online' ? 'Онлайн секция' : `${section.id} секция`} · ${section.room}` : '';

  switch (result.code) {
    case 'checked_in':
    case 'already':
      return (
        <Screen tone="green" icon="check" title="Қош келдіңіз!">
          <p className="font-display text-2xl font-semibold">{where}</p>
          <p className="mt-2 text-lg opacity-90">{guest.full_name}</p>
        </Screen>
      );

    case 'full': {
      const alternatives =
        program?.sections.filter(
          (s) =>
            s.id !== result.section_id &&
            !s.is_cancelled &&
            now < Date.parse(s.ends_at) &&
            s.capacity - (stats.get(s.id)?.taken ?? 0) > 0,
        ) ?? [];
      return (
        <Screen tone="red" icon="x" title="Орын жоқ">
          <p className="text-lg">{where} бөлмесінде бос орын қалмады.</p>
          <div className="mt-6 rounded-2xl bg-white/15 p-4 text-left">
            <p className="font-semibold">Постерлік сессия: Спорт зал, тіркеусіз.</p>
            {alternatives.length > 0 && (
              <>
                <p className="mt-3 font-semibold">Бос орын бар бөлмелер:</p>
                <ul className="mt-1 space-y-0.5">
                  {alternatives.slice(0, 8).map((s) => (
                    <li key={s.id}>
                      {s.id} · {s.room}: {s.capacity - (stats.get(s.id)?.taken ?? 0)} орын
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-sm opacity-90">Сол бөлменің есігіндегі QR-кодты сканерлеңіз.</p>
              </>
            )}
          </div>
        </Screen>
      );
    }

    case 'too_early':
      return (
        <Screen tone="amber" icon="clock" title="Әлі ерте">
          <p className="text-lg">
            {where}
            {section && (
              <>
                <br />
                Есіктегі тіркеу {hhmm(Date.parse(section.starts_at) - 30 * 60_000)} бастап ашылады.
              </>
            )}
          </p>
        </Screen>
      );

    case 'has_role': {
      const own = program?.sections.find((s) => s.id === guest.role_section_id);
      return (
        <Screen tone="blue" icon="mic" title="Сканерлеудің қажеті жоқ">
          <p className="text-lg">
            Сіз {guest.role_section_id} секциясының {guest.role ? roleLabel[guest.role] : ''}
            {own ? ` (${own.room})` : ''}.
          </p>
        </Screen>
      );
    }

    case 'ended':
      return (
        <Screen tone="slate" icon="clock" title="Секция аяқталды">
          <p className="text-lg">{where}</p>
        </Screen>
      );
    case 'cancelled':
      return (
        <Screen tone="slate" icon="x" title="Бұл секция өтпейді">
          <p className="text-lg">{where}</p>
        </Screen>
      );
    default:
      return (
        <Screen tone="slate" icon="scan" title="QR-код танылмады">
          <p className="text-lg">Бөлме есігіндегі QR-кодты қайта сканерлеңіз.</p>
        </Screen>
      );
  }
}

const tones = {
  green: 'bg-emerald-700',
  red: 'bg-red-700',
  amber: 'bg-amber-700',
  blue: 'hero-ground',
  slate: 'bg-navy-800',
};

function Screen({
  tone,
  icon,
  title,
  children,
}: {
  tone: keyof typeof tones;
  icon: IconName;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className={`flex min-h-dvh flex-col items-center justify-center px-6 py-10 text-center text-white ${tones[tone]}`}>
      <div className="pop-in flex size-28 items-center justify-center rounded-full bg-white/15 ring-8 ring-white/10">
        <Icon name={icon} className="size-14" />
      </div>
      <h1 className="enter mt-7 font-display text-[40px] font-bold leading-tight"><span>{title}</span></h1>
      <div className="enter mt-4 w-full max-w-md"><div>{children}</div></div>
      <button
        onClick={() => navigate('/')}
        className="tap mt-10 min-h-13 cursor-pointer rounded-2xl bg-white px-7 py-3.5 font-semibold text-ink shadow-lg"
      >
        Менің күнім
      </button>
    </div>
  );
}
