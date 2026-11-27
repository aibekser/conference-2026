// Bottom sheet with a section's details and the one action that makes sense right now.

import { useState, type ReactNode } from 'react';
import { api, type GuestState, type Section, type Talk } from '../lib/api';
import { bookMessage, cancelMessage } from '../lib/messages';
import { hhmm, sectionName } from '../lib/util';
import { Button, Icon, LiveBadge, Seats } from './ui';
import { phaseOf } from '../lib/clock';
import { confetti } from '../lib/confetti';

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

// Consecutive rows with the same topic and slot → one item with several speakers.
type TalkItem = { topic: string | null; starts_at: string | null; ends_at: string | null; speakers: string[] };
function groupTalks(talks: Talk[]) {
  const out: TalkItem[] = [];
  for (const t of talks) {
    const last = out.at(-1);
    if (last && t.topic && last.topic === t.topic && last.starts_at === t.starts_at) last.speakers.push(t.speaker ?? '');
    else out.push({ topic: t.topic, starts_at: t.starts_at, ends_at: t.ends_at, speakers: t.speaker ? [t.speaker] : [] });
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

  async function run(action: () => Promise<{ ok: boolean; text: string; celebrate?: boolean }>) {
    setBusy(true);
    setMessage('');
    try {
      const r = await action();
      if (r.ok) {
        if (r.celebrate) confetti();
        onChanged(r.text);
      }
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
      return {
        ok: r.ok,
        celebrate: r.code === 'booked' || r.code === 'switched',
        text: r.ok ? `${bookMessage[r.code]} ${sectionName(section.id)}, ${section.room}.` : bookMessage[r.code],
      };
    });
  const cancel = () =>
    run(async () => {
      const r = await api.cancel(guest.id);
      return { ok: r.ok, text: cancelMessage[r.code] };
    });

  function action() {
    if (guest.role) {
      return <Note>Сіз баяндама жасайсыз ({sectionName(guest.role_section_id ?? '')}), тіркелудің қажеті жоқ.</Note>;
    }
    if (section.is_cancelled) return <Note tone="red">Бұл секция өтпейді.</Note>;
    if (started) {
      return isMine ? (
        <Note tone="green">Сіз осы секцияға тіркелгенсіз.</Note>
      ) : (
        <Note>Тіркеу жабылды: секциялар басталып кетті.</Note>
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
    if (current) {
      return confirmSwitch ? (
        <>
          <Note>
            Қазір тіркелгеніңіз: {sectionName(current.id)}, {current.room}. Оның орнына {sectionName(section.id)}{' '}
            таңдайсыз ба? Бұрынғы орныңыз босатылады.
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
    <div className="fade-in fixed inset-0 z-40 flex items-end justify-center bg-ink/55 backdrop-blur-[2px]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={sectionName(section.id)}
        className="sheet-in max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-line bg-white/95 px-5 pb-3 pt-3 backdrop-blur">
          <div>
            <div aria-hidden className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" />
            <p className="text-sm font-semibold text-gold-700 tabular-nums">
              {hhmm(section.starts_at)}–{hhmm(section.ends_at)} · {section.room}
            </p>
            <h2 className="mt-0.5 font-display text-xl font-semibold text-ink">
              {sectionName(section.id)}
            </h2>
          </div>
          <button onClick={onClose} className="tap -mr-2 mt-2 flex size-11 cursor-pointer items-center justify-center rounded-full bg-ivory text-muted hover:text-ink" aria-label="Жабу">
            <Icon name="x" />
          </button>
        </div>

        <div className="px-5 pt-4">
          <p className="text-sm leading-snug text-muted">{section.theme_title}</p>
          {section.moderator && (
            <p className="mt-3 text-sm">
              <span className="text-muted">Модератор: </span>
              <span className="font-semibold text-ink">{section.moderator}</span>
            </p>
          )}

          <div className="mt-4">
            <Seats free={free} capacity={section.capacity} />
          </div>

          <h3 className="mt-6 text-xs font-semibold uppercase tracking-[0.14em] text-gold-700">{section.id === 'poster' ? 'Постерлер' : 'Баяндамалар'}</h3>
          {talks.length === 0 ? (
            <p className="mt-2 text-muted">Кейін жарияланады</p>
          ) : (
            <ol className="mt-2 space-y-3">
              {groupTalks(talks).map((t, i) => {
                // The talk on stage right now is outlined; finished ones fade.
                const phase = t.starts_at && t.ends_at ? phaseOf(t.starts_at, t.ends_at, now) : 'future';
                return (
                <li
                  key={i}
                  aria-current={phase === 'now' ? 'time' : undefined}
                  className={`rounded-2xl bg-ivory p-3.5 ${phase === 'now' ? 'ring-2 ring-leaf-500' : ''} ${phase === 'past' ? 'opacity-55' : ''}`}
                >
                  {t.starts_at && (
                    <p className="mb-1 flex items-center gap-2 text-xs font-semibold text-gold-700 tabular-nums">
                      {hhmm(t.starts_at)}–{t.ends_at ? hhmm(t.ends_at) : ''}
                      {phase === 'now' && <LiveBadge />}
                    </p>
                  )}
                  <p className={t.topic ? 'font-medium leading-snug text-ink' : 'italic text-muted'}>
                    {t.topic ?? 'Тақырыбы кейін жарияланады'}
                  </p>
                  {t.speakers.length > 0 && <p className="mt-1 flex gap-1.5 text-sm text-muted"><Icon name="mic" className="mt-0.5 size-3.5 shrink-0" />{t.speakers.join(', ')}</p>}
                </li>
                );
              })}
            </ol>
          )}

        </div>

        {/* Pinned to the bottom: the action stays visible however long the talks list is. */}
        <div className="sticky bottom-0 mt-5 border-t border-line bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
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
    slate: 'bg-ivory text-ink/80',
    green: 'bg-leaf-50 text-leaf-800',
    red: 'bg-red-50 text-red-800',
  };
  return <p className={`rounded-2xl p-3.5 text-[15px] font-medium ${tones[tone]}`}>{children}</p>;
}
