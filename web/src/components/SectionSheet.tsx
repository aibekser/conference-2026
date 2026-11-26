// Bottom sheet with a section's details and the one action that makes sense right now.

import { useState, type ReactNode } from 'react';
import { api, type GuestState, type Section, type Talk } from '../lib/api';
import { bookMessage, cancelMessage } from '../lib/messages';
import { hhmm } from '../lib/util';
import { Button, Seats } from './ui';

type Props = {
  section: Section;
  talks: Talk[];
  free: number;
  guest: GuestState;
  current: Section | undefined; // the section the guest is registered in, if any
  now: number;
  onClose: () => void;
  onChanged: (message: string) => void;
};

// Consecutive rows with the same topic → one item with several speakers.
function groupTalks(talks: Talk[]) {
  const out: { topic: string | null; speakers: string[] }[] = [];
  for (const t of talks) {
    const last = out.at(-1);
    if (last && t.topic && last.topic === t.topic) last.speakers.push(t.speaker ?? '');
    else out.push({ topic: t.topic, speakers: t.speaker ? [t.speaker] : [] });
  }
  return out;
}

export default function SectionSheet({ section, talks, free, guest, current, now, onClose, onChanged }: Props) {
  const [busy, setBusy] = useState(false);
  const [confirmSwitch, setConfirmSwitch] = useState(false);
  const [message, setMessage] = useState('');

  const reg = guest.registration;
  const isMine = reg?.section_id === section.id;
  const started = now >= Date.parse(section.starts_at);

  async function run(action: () => Promise<{ ok: boolean; text: string }>) {
    setBusy(true);
    setMessage('');
    try {
      const r = await action();
      if (r.ok) onChanged(r.text);
      else setMessage(r.text);
    } catch {
      setMessage('Байланыс қатесі. Қайталап көріңіз.');
    } finally {
      setBusy(false);
      setConfirmSwitch(false);
    }
  }

  const book = () =>
    run(async () => {
      const r = await api.book(guest.id, section.id);
      return { ok: r.ok, text: r.ok ? `${bookMessage[r.code]} ${section.id} секция, ${section.room}.` : bookMessage[r.code] };
    });
  const cancel = () =>
    run(async () => {
      const r = await api.cancel(guest.id);
      return { ok: r.ok, text: cancelMessage[r.code] };
    });

  function action() {
    if (guest.role) {
      return <Note>Сіз {guest.role_section_id} секциясында жұмыс істейсіз, тіркелудің қажеті жоқ.</Note>;
    }
    if (section.is_cancelled) return <Note tone="red">Бұл секция өтпейді.</Note>;
    if (isMine && reg?.state === 'checked_in') return <Note tone="green">Сіз осы секциядасыз ✓</Note>;
    if (started) {
      return (
        <Note>
          Онлайн тіркеу жабылды. Бос орын болса, бөлме есігіндегі QR-кодты сканерлеп кіре аласыз.
        </Note>
      );
    }
    if (isMine) {
      return (
        <>
          <Note tone="green">Сіз осы секцияға тіркелгенсіз.</Note>
          <Button variant="danger" busy={busy} className="mt-3 w-full" onClick={cancel}>
            Тіркеуден бас тарту
          </Button>
        </>
      );
    }
    if (free <= 0) return <Note tone="red">Орын қалмады.</Note>;
    if (current && reg?.state !== 'missed') {
      return confirmSwitch ? (
        <>
          <Note>
            Сіз {current.id} секциясына ({current.room}) тіркелгенсіз. {section.id} секциясына ауысасыз ба? Бұрынғы
            орныңыз босатылады.
          </Note>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setConfirmSwitch(false)}>
              Жоқ
            </Button>
            <Button busy={busy} onClick={book}>
              Ауысу
            </Button>
          </div>
        </>
      ) : (
        <Button className="w-full" onClick={() => setConfirmSwitch(true)}>
          Осы секцияға ауысу
        </Button>
      );
    }
    return (
      <Button busy={busy} className="w-full" onClick={book}>
        Тіркелу
      </Button>
    );
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/50" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${section.id} секция`}
        className="max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-start justify-between gap-3 border-b border-slate-100 bg-white px-5 pb-3 pt-5">
          <div>
            <p className="text-sm font-semibold text-sky-800">
              {hhmm(section.starts_at)}–{hhmm(section.ends_at)} · {section.room}
            </p>
            <h2 className="text-xl font-bold text-slate-900">
              {section.id === 'online' ? 'Онлайн секция' : `${section.id} секция`}
            </h2>
          </div>
          <button onClick={onClose} className="-mr-2 rounded-full p-2 text-2xl leading-none text-slate-400" aria-label="Жабу">
            ×
          </button>
        </div>

        <div className="px-5 pt-4">
          <p className="text-sm text-slate-600">{section.theme_title}</p>
          {section.moderator && (
            <p className="mt-3 text-sm">
              <span className="text-slate-500">Модератор: </span>
              <span className="font-semibold text-slate-900">{section.moderator}</span>
            </p>
          )}

          <div className="mt-4">
            <Seats free={free} capacity={section.capacity} />
          </div>

          <h3 className="mt-5 text-sm font-semibold uppercase tracking-wide text-slate-500">Баяндамалар</h3>
          {talks.length === 0 ? (
            <p className="mt-2 text-slate-500">Кейін жарияланады</p>
          ) : (
            <ol className="mt-2 space-y-3">
              {groupTalks(talks).map((t, i) => (
                <li key={i} className="rounded-xl bg-slate-50 p-3">
                  <p className={t.topic ? 'font-medium text-slate-900' : 'italic text-slate-500'}>
                    {t.topic ?? 'Тақырыбы кейін жарияланады'}
                  </p>
                  {t.speakers.length > 0 && <p className="mt-1 text-sm text-slate-600">{t.speakers.join(', ')}</p>}
                </li>
              ))}
            </ol>
          )}

        </div>

        {/* Pinned to the bottom: the action stays visible however long the talks list is. */}
        <div className="sticky bottom-0 mt-5 border-t border-slate-100 bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
          {action()}
          {message && (
            <p role="alert" className="mt-3 text-sm font-medium text-red-700">
              {message}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function Note({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'green' | 'red' }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-700',
    green: 'bg-emerald-50 text-emerald-800',
    red: 'bg-red-50 text-red-800',
  };
  return <p className={`rounded-xl p-3 text-[15px] font-medium ${tones[tone]}`}>{children}</p>;
}
