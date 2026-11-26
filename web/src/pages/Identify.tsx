// Entrance flow: phone → "Is this you?" → done. Not found → walk-in with name + phone.

import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import { digits, guestStore } from '../lib/util';
import { Button, Card, ErrorText, Field, Hero, Icon } from '../components/ui';
import logo from '../assets/nis-turkistan-logo.webp';

type Step =
  | { kind: 'phone' }
  | { kind: 'confirm'; matches: { id: string; full_name: string }[] }
  | { kind: 'walkin' };

export default function Identify({ onDone }: { onDone: () => void }) {
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [step, setStep] = useState<Step>({ kind: 'phone' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const choose = (id: string) => {
    guestStore.set(id);
    onDone();
  };

  async function submitPhone(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (digits(phone).length < 10) return setError('Нөмірді толық енгізіңіз, мысалы: 8 705 123 45 67');
    setBusy(true);
    try {
      const matches = await api.findGuest(phone);
      setStep(matches.length ? { kind: 'confirm', matches } : { kind: 'walkin' });
    } catch {
      setError('Байланыс қатесі. Қайталап көріңіз.');
    } finally {
      setBusy(false);
    }
  }

  async function submitWalkin(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (name.trim().length < 3) return setError('Аты-жөніңізді толық жазыңыз');
    setBusy(true);
    try {
      choose(await api.createWalkin(name, phone));
    } catch {
      setError('Тіркеу сәтсіз аяқталды. Қайталап көріңіз.');
    } finally {
      setBusy(false);
    }
  }

  const back = () => {
    setError('');
    setStep({ kind: 'phone' });
  };

  return (
    <div className="min-h-dvh bg-ivory">
      <Hero big>
        <h1 className="font-display text-[34px] font-bold leading-[1.05]">Қош келдіңіз!</h1>
        <p className="mt-3 max-w-[30ch] text-white/80">
          Мектебімізге 5 жыл. Мерейтойлық конференцияның бағдарламасын көріп, секцияға тіркеліңіз.
        </p>
      </Hero>

      <main className="relative mx-auto -mt-4 max-w-md px-4 pb-10">
        {step.kind === 'phone' && (
          <Card className="sheet-in">
            <form onSubmit={submitPhone} noValidate>
              <Field
                id="phone"
                label="Телефон нөміріңіз"
                hint="Конференцияға өтінім бергенде көрсеткен нөмір"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="8 705 123 45 67"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                autoFocus
              />
              <ErrorText text={error} />
              <Button type="submit" busy={busy} className="mt-5 w-full">
                Жалғастыру
              </Button>
            </form>
          </Card>
        )}

        {step.kind === 'confirm' && (
          <Card className="sheet-in">
            {step.matches.length === 1 ? (
              <>
                <p className="text-muted">Бұл сізсіз бе?</p>
                <p className="mt-1 font-display text-xl font-semibold leading-snug text-ink">{step.matches[0].full_name}</p>
                <Button className="mt-5 w-full" onClick={() => choose(step.matches[0].id)}>
                  Иә, бұл мен
                </Button>
              </>
            ) : (
              <>
                <p className="text-muted">Бұл нөмір бойынша бірнеше адам табылды. Өзіңізді таңдаңыз:</p>
                <div className="mt-4 space-y-2">
                  {step.matches.map((m) => (
                    <Button key={m.id} variant="secondary" className="w-full text-left" onClick={() => choose(m.id)}>
                      {m.full_name}
                    </Button>
                  ))}
                </div>
              </>
            )}
            <Button variant="ghost" className="mt-2 w-full" onClick={() => setStep({ kind: 'walkin' })}>
              Жоқ, бұл мен емеспін
            </Button>
          </Card>
        )}

        {step.kind === 'walkin' && (
          <Card className="sheet-in">
            <form onSubmit={submitWalkin} noValidate>
              <p className="font-display font-semibold text-ink">Нөміріңіз тізімнен табылмады</p>
              <p className="mt-1.5 text-sm text-muted">
                Нөмірді тексеріңіз: <span className="font-semibold text-ink">{phone}</span>. Дұрыс болса, аты-жөніңізді
                жазып тіркеліңіз.
              </p>
              <div className="mt-5">
                <Field
                  id="name"
                  label="Аты-жөніңіз"
                  autoComplete="name"
                  placeholder="Тегі Аты Әкесінің аты"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoFocus
                />
              </div>
              <ErrorText text={error} />
              <Button type="submit" busy={busy} className="mt-5 w-full">
                Тіркелу
              </Button>
            </form>
          </Card>
        )}

        {step.kind !== 'phone' && (
          <Button variant="ghost" className="mt-3 w-full" onClick={back}>
            <span className="inline-flex items-center gap-2">
              <Icon name="left" className="size-4" />
              Нөмірді қайта енгізу
            </span>
          </Button>
        )}

        {/* The logo has a white ground: multiply melts it into the ivory page. width/height reserve its space. */}
        <img
          src={logo}
          alt="Назарбаев Зияткерлік мектебі, Түркістан"
          width={480}
          height={495}
          className="fade-in mx-auto mt-8 w-[150px] mix-blend-multiply"
        />
      </main>
    </div>
  );
}
