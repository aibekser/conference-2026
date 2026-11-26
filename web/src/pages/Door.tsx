// Opened by scanning the QR poster on a room door: /d/<token>.
// Full-screen green or red so the volunteer at the door can read it from a distance.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api, type CheckInCode, type GuestState, type Program, type Stat } from '../lib/api';
import { roleLabel } from '../lib/messages';
import { guestStore, hhmm, navigate } from '../lib/util';
import { Spinner } from '../components/ui';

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
        onChanged();
      },
      () => setResult('error'),
    );
  }, [guest.id, token, onChanged, onUnknownGuest]);

  if (!result) return <Spinner label="Тексерілуде…" />;
  if (result === 'error') {
    return (
      <Screen tone="slate" icon="!" title="Байланыс қатесі">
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
        <Screen tone="green" icon="✓" title="Қош келдіңіз!">
          <p className="text-2xl font-bold">{where}</p>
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
        <Screen tone="red" icon="✕" title="Орын жоқ">
          <p className="text-lg">{where} бөлмесінде бос орын қалмады.</p>
          <div className="mt-6 rounded-2xl bg-white/15 p-4 text-left">
            <p className="font-semibold">Постерлық сессия: Спорт зал, тіркеусіз.</p>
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
        <Screen tone="amber" icon="⏱" title="Әлі ерте">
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
        <Screen tone="blue" icon="★" title="Сканерлеудің қажеті жоқ">
          <p className="text-lg">
            Сіз {guest.role_section_id} секциясының {guest.role ? roleLabel[guest.role] : ''}
            {own ? ` (${own.room})` : ''}.
          </p>
        </Screen>
      );
    }

    case 'ended':
      return (
        <Screen tone="slate" icon="·" title="Секция аяқталды">
          <p className="text-lg">{where}</p>
        </Screen>
      );
    case 'cancelled':
      return (
        <Screen tone="slate" icon="·" title="Бұл секция өтпейді">
          <p className="text-lg">{where}</p>
        </Screen>
      );
    default:
      return (
        <Screen tone="slate" icon="?" title="QR-код танылмады">
          <p className="text-lg">Бөлме есігіндегі QR-кодты қайта сканерлеңіз.</p>
        </Screen>
      );
  }
}

const tones = {
  green: 'bg-emerald-600',
  red: 'bg-red-600',
  amber: 'bg-amber-500',
  blue: 'bg-sky-800',
  slate: 'bg-slate-700',
};

function Screen({
  tone,
  icon,
  title,
  children,
}: {
  tone: keyof typeof tones;
  icon: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className={`flex min-h-dvh flex-col items-center justify-center px-6 py-10 text-center text-white ${tones[tone]}`}>
      <div className="flex size-24 items-center justify-center rounded-full bg-white/20 text-5xl font-bold" aria-hidden>
        {icon}
      </div>
      <h1 className="mt-6 text-4xl font-extrabold">{title}</h1>
      <div className="mt-4 w-full max-w-md">{children}</div>
      <button
        onClick={() => navigate('/')}
        className="mt-10 rounded-xl bg-white px-6 py-3 font-semibold text-slate-900 shadow"
      >
        Менің күнім
      </button>
    </div>
  );
}
