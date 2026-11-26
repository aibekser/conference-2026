// Entrance flow: phone → "Is this you?" → done. Not found → walk-in with name + phone.

import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import { digits, guestStore } from '../lib/util';
import { Button, Card, ErrorText, Header } from '../components/ui';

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
    <div className="min-h-dvh bg-slate-50">
      <Header />
      <main className="mx-auto max-w-md px-4 py-6">
        <h1 className="text-2xl font-bold text-slate-900">Қош келдіңіз!</h1>
        <p className="mt-1 text-slate-600">Секцияға тіркелу үшін алдымен өзіңізді көрсетіңіз.</p>

        {step.kind === 'phone' && (
          <Card className="mt-5">
            <form onSubmit={submitPhone}>
              <label htmlFor="phone" className="block font-semibold text-slate-800">
                Телефон нөміріңіз
              </label>
              <p className="mt-0.5 text-sm text-slate-500">Конференцияға өтінім бергенде көрсеткен нөмір</p>
              <input
                id="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="8 705 123 45 67"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-3 w-full rounded-xl border border-slate-300 px-4 py-3 text-xl tracking-wide outline-none focus:border-sky-700 focus:ring-2 focus:ring-sky-700/20"
                autoFocus
              />
              <ErrorText text={error} />
              <Button type="submit" busy={busy} className="mt-4 w-full">
                Жалғастыру
              </Button>
            </form>
          </Card>
        )}

        {step.kind === 'confirm' && (
          <Card className="mt-5">
            {step.matches.length === 1 ? (
              <>
                <p className="text-slate-600">Бұл сізсіз бе?</p>
                <p className="mt-1 text-xl font-bold text-slate-900">{step.matches[0].full_name}</p>
                <Button className="mt-5 w-full" onClick={() => choose(step.matches[0].id)}>
                  Иә, бұл мен
                </Button>
              </>
            ) : (
              <>
                <p className="text-slate-600">Бұл нөмір бойынша бірнеше адам табылды. Өзіңізді таңдаңыз:</p>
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
          <Card className="mt-5">
            <form onSubmit={submitWalkin}>
              <p className="font-semibold text-slate-800">Нөміріңіз тізімнен табылмады</p>
              <p className="mt-1 text-sm text-slate-600">
                Нөмірді тексеріңіз: <span className="font-semibold">{phone}</span>. Дұрыс болса, аты-жөніңізді жазып
                тіркеліңіз.
              </p>
              <label htmlFor="name" className="mt-4 block font-semibold text-slate-800">
                Аты-жөніңіз
              </label>
              <input
                id="name"
                autoComplete="name"
                placeholder="Тегі Аты Әкесінің аты"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3 text-lg outline-none focus:border-sky-700 focus:ring-2 focus:ring-sky-700/20"
                autoFocus
              />
              <ErrorText text={error} />
              <Button type="submit" busy={busy} className="mt-4 w-full">
                Тіркелу
              </Button>
            </form>
          </Card>
        )}

        {step.kind !== 'phone' && (
          <Button variant="ghost" className="mt-3 w-full" onClick={back}>
            ← Нөмірді қайта енгізу
          </Button>
        )}
      </main>
    </div>
  );
}
