// /leads: read-only dashboard for the organizers.
// Login = Supabase Auth (one shared account). The database decides what a lead may read:
// RLS policies call is_lead(), which checks the login email against the lead_emails table.

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { api, supabase, type Program, type Section } from '../lib/api';
import { GRACE_MS, hhmm } from '../lib/util';
import { Button, ErrorText, Spinner } from '../components/ui';

type LeadGuest = {
  id: string;
  list_no: number | null;
  full_name: string;
  workplace: string | null;
  position: string | null;
  phone: string | null;
  is_staff: boolean;
  is_walkin: boolean;
  role: 'moderator' | 'speaker' | null;
  role_section_id: string | null;
};
type LeadReg = {
  guest_id: string;
  section_id: string;
  source: 'online' | 'door';
  created_at: string;
  checked_in_at: string | null;
};
export type Status = 'checked_in' | 'booked' | 'missed' | 'none' | 'role';
export type Row = LeadGuest & { reg: LeadReg | null; section: Section | null; status: Status };

export const statusLabel: Record<Status, string> = {
  checked_in: 'Келді',
  booked: 'Тіркелген',
  missed: 'Келмеді',
  none: 'Тіркелмеген',
  role: 'Модератор / баяндамашы',
};
const statusTone: Record<Status, string> = {
  checked_in: 'bg-emerald-100 text-emerald-800',
  booked: 'bg-sky-100 text-sky-800',
  missed: 'bg-amber-100 text-amber-800',
  none: 'bg-slate-100 text-slate-600',
  role: 'bg-violet-100 text-violet-800',
};

// ---------------------------------------------------------------------------

function useSession() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}

export default function Leads() {
  const session = useSession();
  const [allowed, setAllowed] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    if (!session) return setAllowed(undefined);
    supabase.rpc('is_lead').then(({ data }) => setAllowed(data === true));
  }, [session]);

  if (session === undefined) return <Spinner />;
  if (!session) return <Login />;
  if (allowed === undefined) return <Spinner />;
  if (!allowed) {
    return (
      <Centered>
        <p className="font-semibold text-slate-900">{session.user.email} үшін рұқсат жоқ.</p>
        <Button variant="secondary" className="mt-4 w-full" onClick={() => supabase.auth.signOut()}>
          Шығу
        </Button>
      </Centered>
    );
  }
  return <Dashboard email={session.user.email ?? ''} />;
}

function Centered({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-100 px-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">{children}</div>
    </div>
  );
}

function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) setError('Email немесе құпиясөз қате.');
  }

  return (
    <Centered>
      <h1 className="text-xl font-bold text-slate-900">Ұйымдастырушылар панелі</h1>
      <form onSubmit={submit} className="mt-5 space-y-3">
        <input
          type="email"
          autoComplete="username"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-xl border border-slate-300 px-4 py-3"
          required
        />
        <input
          type="password"
          autoComplete="current-password"
          placeholder="Құпиясөз"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-xl border border-slate-300 px-4 py-3"
          required
        />
        <ErrorText text={error} />
        <Button busy={busy} className="w-full" type="submit">
          Кіру
        </Button>
      </form>
    </Centered>
  );
}

// ---------------------------------------------------------------------------

async function loadAll() {
  const [program, guests, regs] = await Promise.all([
    api.program(),
    supabase
      .from('guests')
      .select('id,list_no,full_name,workplace,position,phone,is_staff,is_walkin,role,role_section_id')
      .order('full_name')
      .range(0, 4999),
    supabase
      .from('registrations')
      .select('guest_id,section_id,source,created_at,checked_in_at')
      .eq('status', 'active')
      .range(0, 4999),
  ]);
  if (guests.error) throw guests.error;
  if (regs.error) throw regs.error;
  return { program, guests: guests.data as LeadGuest[], regs: regs.data as LeadReg[] };
}

function statusOf(g: LeadGuest, reg: LeadReg | null, section: Section | null, now: number): Status {
  if (g.role) return 'role';
  if (!reg || !section) return 'none';
  if (reg.checked_in_at) return 'checked_in';
  return now >= Date.parse(section.starts_at) + GRACE_MS ? 'missed' : 'booked';
}

type Data = { program: Program; guests: LeadGuest[]; regs: LeadReg[] };

function Dashboard({ email }: { email: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState(0);
  const [tab, setTab] = useState<'sections' | 'guests'>('sections');
  const [openSection, setOpenSection] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());

  const refresh = useCallback(async () => {
    try {
      setData(await loadAll());
      setError('');
      setUpdatedAt(Date.now());
      setNow(Date.now());
    } catch {
      setError('Деректер жаңартылмады. Интернетті тексеріңіз.');
    }
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(() => document.visibilityState === 'visible' && refresh(), 20_000);
    return () => clearInterval(t);
  }, [refresh]);

  const rows = useMemo<Row[]>(() => {
    if (!data) return [];
    const regBy = new Map(data.regs.map((r) => [r.guest_id, r]));
    const secBy = new Map(data.program.sections.map((s) => [s.id, s]));
    return data.guests.map((g) => {
      const reg = regBy.get(g.id) ?? null;
      const section = reg ? (secBy.get(reg.section_id) ?? null) : null;
      return { ...g, reg, section, status: statusOf(g, reg, section, now) };
    });
  }, [data, now]);

  if (!data) return error ? <Spinner label={error} /> : <Spinner />;

  const sections = data.program.sections;
  const count = (f: (r: Row) => boolean) => rows.filter(f).length;
  const holding = (r: Row) => r.status === 'booked' || r.status === 'checked_in';
  const capacity = sections.filter((s) => !s.is_cancelled).reduce((a, s) => a + s.capacity, 0);
  const taken = count(holding);

  const kpis = [
    { label: 'Тізімдегі қонақтар', value: count((r) => !r.is_walkin), sub: `оның ішінде ${count((r) => !r.is_walkin && r.is_staff)} қызметкер` },
    { label: 'Секцияға тіркелген', value: count((r) => r.reg !== null), sub: `${count((r) => r.reg !== null && r.is_staff)} қызметкер · ${count((r) => r.reg !== null && !r.is_staff)} сырттан` },
    { label: 'Келді (QR)', value: count((r) => r.status === 'checked_in'), sub: `${count((r) => r.status === 'checked_in' && r.is_staff)} қызметкер · ${count((r) => r.status === 'checked_in' && !r.is_staff)} сырттан` },
    { label: 'Келмеді', value: count((r) => r.status === 'missed'), sub: 'орны босатылды' },
    { label: 'Тізімде жоқ, жаңа', value: count((r) => r.is_walkin), sub: 'өздері тіркелген' },
    { label: 'Бос орын', value: Math.max(0, capacity - taken), sub: `барлығы ${capacity}` },
  ];

  const open = openSection ? sections.find((s) => s.id === openSection) : undefined;

  return (
    <div className="min-h-dvh bg-slate-100">
      <header className="bg-sky-950 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-300">Ұйымдастырушылар панелі · 28 қараша</p>
            <p className="font-semibold">Секциялық отырыстар 11:30–12:30</p>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <span className="text-sky-200 tabular-nums">Жаңартылды {hhmm(updatedAt)}</span>
            <button onClick={refresh} className="rounded-lg bg-white/10 px-3 py-2 font-semibold hover:bg-white/20">
              ↻
            </button>
            <button
              onClick={() => exportExcel(rows, sections, now)}
              className="rounded-lg bg-white px-3 py-2 font-semibold text-sky-950 hover:bg-sky-50"
            >
              Excel
            </button>
            <button
              onClick={() => supabase.auth.signOut()}
              className="rounded-lg px-3 py-2 text-sky-200 hover:bg-white/10"
              title={email}
            >
              Шығу
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5">
        {error && <p className="mb-3 rounded-xl bg-red-50 p-3 text-sm font-medium text-red-800">{error}</p>}

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          {kpis.map((k) => (
            <div key={k.label} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
              <p className="text-sm text-slate-500">{k.label}</p>
              <p className="mt-1 text-3xl font-bold text-slate-900 tabular-nums">{k.value}</p>
              <p className="mt-1 text-xs text-slate-500">{k.sub}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 flex gap-1 rounded-xl bg-slate-200 p-1 text-sm font-semibold sm:w-fit">
          {(
            [
              ['sections', 'Секциялар'],
              ['guests', 'Қонақтар'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex-1 rounded-lg px-5 py-2 sm:flex-none ${tab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'sections' ? (
          <SectionsView sections={sections} rows={rows} onOpen={setOpenSection} />
        ) : (
          <GuestsView rows={rows} />
        )}
      </main>

      {open && <SectionPeople section={open} rows={rows.filter((r) => r.reg?.section_id === open.id)} onClose={() => setOpenSection(null)} />}
    </div>
  );
}

// ---------------------------------------------------------------------------

function SectionsView({ sections, rows, onOpen }: { sections: Section[]; rows: Row[]; onOpen: (id: string) => void }) {
  return (
    <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      {sections.map((s) => {
        const people = rows.filter((r) => r.reg?.section_id === s.id);
        const checked = people.filter((r) => r.status === 'checked_in').length;
        const booked = people.filter((r) => r.status === 'booked').length;
        const missed = people.filter((r) => r.status === 'missed').length;
        const free = s.capacity - checked - booked;
        const pct = (n: number) => `${Math.min(100, (n / s.capacity) * 100)}%`;
        return (
          <button
            key={s.id}
            onClick={() => onOpen(s.id)}
            className={`rounded-2xl bg-white p-4 text-left ring-1 ring-slate-200 hover:ring-sky-400 ${s.is_cancelled ? 'opacity-60' : ''}`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-bold text-slate-900">
                {s.id === 'online' ? 'Онлайн' : s.id} <span className="font-semibold text-slate-500">· {s.room}</span>
              </p>
              <p className={`text-sm font-semibold tabular-nums ${free <= 0 ? 'text-red-700' : 'text-slate-500'}`}>
                {s.is_cancelled ? 'Өтпейді' : free <= 0 ? 'Толды' : `${free} бос`}
              </p>
            </div>
            <p className="mt-0.5 truncate text-sm text-slate-500">{s.moderator ?? '—'}</p>
            {/* green = came, blue = registered, not yet scanned */}
            <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-slate-200">
              <div className="bg-emerald-500" style={{ width: pct(checked) }} />
              <div className="bg-sky-500" style={{ width: pct(booked) }} />
            </div>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
              <span className="text-emerald-700">Келді {checked}</span>
              <span className="text-sky-700">Күтілуде {booked}</span>
              {missed > 0 && <span className="text-amber-700">Келмеді {missed}</span>}
              <span className="text-slate-500">/ {s.capacity}</span>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function SectionPeople({ section, rows, onClose }: { section: Section; rows: Row[]; onClose: () => void }) {
  const order: Status[] = ['checked_in', 'booked', 'missed'];
  const sorted = [...rows].sort((a, b) => order.indexOf(a.status) - order.indexOf(b.status) || a.full_name.localeCompare(b.full_name));
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-900/40" onClick={onClose}>
      <div className="h-full w-full max-w-lg overflow-y-auto bg-white" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 flex items-start justify-between gap-3 border-b border-slate-100 bg-white px-5 py-4">
          <div>
            <p className="text-sm font-semibold text-sky-800">
              {hhmm(section.starts_at)}–{hhmm(section.ends_at)} · {section.room}
            </p>
            <h2 className="text-xl font-bold text-slate-900">{section.id === 'online' ? 'Онлайн секция' : `${section.id} секция`}</h2>
            <p className="text-sm text-slate-500">Модератор: {section.moderator ?? '—'}</p>
          </div>
          <button onClick={onClose} className="-mr-2 rounded-full p-2 text-2xl leading-none text-slate-400" aria-label="Жабу">
            ×
          </button>
        </div>
        {sorted.length === 0 ? (
          <p className="px-5 py-6 text-slate-500">Әзірге ешкім тіркелмеген.</p>
        ) : (
          <ol className="divide-y divide-slate-100">
            {sorted.map((r, i) => (
              <li key={r.id} className="flex items-start gap-3 px-5 py-3">
                <span className="w-6 shrink-0 pt-0.5 text-right text-sm text-slate-400 tabular-nums">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900">
                    {r.full_name}
                    {r.is_staff && <Tag className="ml-2 bg-yellow-100 text-yellow-800">қызметкер</Tag>}
                    {r.is_walkin && <Tag className="ml-2 bg-slate-100 text-slate-600">жаңа</Tag>}
                  </p>
                  <p className="truncate text-sm text-slate-500">{r.workplace ?? r.phone ?? ''}</p>
                </div>
                <div className="shrink-0 text-right">
                  <Tag className={statusTone[r.status]}>{statusLabel[r.status]}</Tag>
                  <p className="mt-1 text-xs text-slate-400 tabular-nums">
                    {r.reg?.checked_in_at ? hhmm(r.reg.checked_in_at) : ''}
                    {r.reg?.source === 'door' ? ' · есікте' : ''}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

const filters: { id: string; label: string; test: (r: Row) => boolean }[] = [
  { id: 'all', label: 'Барлығы', test: () => true },
  { id: 'reg', label: 'Тіркелген', test: (r) => r.reg !== null },
  { id: 'in', label: 'Келді', test: (r) => r.status === 'checked_in' },
  { id: 'missed', label: 'Келмеді', test: (r) => r.status === 'missed' },
  { id: 'none', label: 'Тіркелмеген', test: (r) => r.status === 'none' },
  { id: 'walkin', label: 'Жаңа', test: (r) => r.is_walkin },
  { id: 'staff', label: 'Қызметкерлер', test: (r) => r.is_staff },
];

function GuestsView({ rows }: { rows: Row[] }) {
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const test = filters.find((f) => f.id === filter)!.test;
  const needle = q.trim().toLowerCase();
  const qDigits = needle.replace(/\D/g, '');
  const shown = rows.filter(
    (r) =>
      test(r) &&
      (!needle ||
        r.full_name.toLowerCase().includes(needle) ||
        (r.workplace ?? '').toLowerCase().includes(needle) ||
        (qDigits.length >= 4 && (r.phone ?? '').replace(/\D/g, '').includes(qDigits))),
  );

  return (
    <div className="mt-4 rounded-2xl bg-white ring-1 ring-slate-200">
      <div className="space-y-3 border-b border-slate-100 p-4">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Аты-жөні, мекеме немесе телефон"
          className="w-full rounded-xl border border-slate-300 px-4 py-2.5"
        />
        <div className="flex flex-wrap gap-2">
          {filters.map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`rounded-full px-3 py-1.5 text-sm font-semibold ${filter === f.id ? 'bg-sky-800 text-white' : 'bg-slate-100 text-slate-700'}`}
            >
              {f.label} <span className="opacity-70 tabular-nums">{rows.filter(f.test).length}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-500">
            <tr>
              <th className="px-4 py-2 font-semibold">Аты-жөні</th>
              <th className="hidden px-4 py-2 font-semibold md:table-cell">Мекеме</th>
              <th className="px-4 py-2 font-semibold">Секция</th>
              <th className="px-4 py-2 font-semibold">Күйі</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {shown.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2.5">
                  <p className="font-medium text-slate-900">
                    {r.full_name}
                    {r.is_staff && <Tag className="ml-2 bg-yellow-100 text-yellow-800">қызметкер</Tag>}
                    {r.is_walkin && <Tag className="ml-2 bg-slate-100 text-slate-600">жаңа</Tag>}
                  </p>
                  <p className="text-xs text-slate-500 md:hidden">{r.workplace}</p>
                </td>
                <td className="hidden max-w-xs truncate px-4 py-2.5 text-slate-600 md:table-cell">{r.workplace}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-slate-700">
                  {r.section ? `${r.section.id} · ${r.section.room}` : r.role ? `${r.role_section_id}` : '—'}
                </td>
                <td className="whitespace-nowrap px-4 py-2.5">
                  <Tag className={statusTone[r.status]}>{statusLabel[r.status]}</Tag>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className="p-6 text-center text-slate-500">Ешкім табылмады.</p>}
      </div>
    </div>
  );
}

function Tag({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${className}`}>{children}</span>;
}

// ---------------------------------------------------------------------------
// Excel export. exceljs is ~1 MB, so it loads only when a lead presses the button
// (guests never download it).

async function exportExcel(rows: Row[], sections: Section[], now: number) {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();

  const sum = wb.addWorksheet('Секциялар');
  sum.columns = [
    { header: 'Секция', key: 'id', width: 10 },
    { header: 'Бөлме', key: 'room', width: 14 },
    { header: 'Модератор', key: 'moderator', width: 32 },
    { header: 'Орын', key: 'capacity', width: 8 },
    { header: 'Тіркелген', key: 'reg', width: 11 },
    { header: 'Келді', key: 'in', width: 8 },
    { header: 'Келмеді', key: 'missed', width: 9 },
    { header: 'Қызметкер', key: 'staff', width: 11 },
    { header: 'Сырттан', key: 'ext', width: 9 },
  ];
  for (const s of sections) {
    const p = rows.filter((r) => r.reg?.section_id === s.id);
    sum.addRow({
      id: s.id,
      room: s.room,
      moderator: s.moderator ?? '',
      capacity: s.capacity,
      reg: p.length,
      in: p.filter((r) => r.status === 'checked_in').length,
      missed: p.filter((r) => r.status === 'missed').length,
      staff: p.filter((r) => r.is_staff).length,
      ext: p.filter((r) => !r.is_staff).length,
    });
  }

  const all = wb.addWorksheet('Қонақтар');
  all.columns = [
    { header: '№ тізімде', key: 'no', width: 10 },
    { header: 'Аты-жөні', key: 'name', width: 34 },
    { header: 'Мекеме', key: 'work', width: 36 },
    { header: 'Лауазымы', key: 'pos', width: 24 },
    { header: 'Телефон', key: 'phone', width: 18 },
    { header: 'Қызметкер', key: 'staff', width: 11 },
    { header: 'Жаңа (тізімде жоқ)', key: 'walkin', width: 12 },
    { header: 'Секция', key: 'section', width: 10 },
    { header: 'Бөлме', key: 'room', width: 14 },
    { header: 'Күйі', key: 'status', width: 24 },
    { header: 'Келген уақыты', key: 'time', width: 12 },
    { header: 'Қайдан тіркелді', key: 'source', width: 14 },
  ];
  for (const r of rows) {
    all.addRow({
      no: r.list_no ?? '',
      name: r.full_name,
      work: r.workplace ?? '',
      pos: r.position ?? '',
      phone: r.phone ?? '',
      staff: r.is_staff ? 'иә' : '',
      walkin: r.is_walkin ? 'иә' : '',
      section: r.section?.id ?? r.role_section_id ?? '',
      room: r.section?.room ?? '',
      status: statusLabel[r.status],
      time: r.reg?.checked_in_at ? hhmm(r.reg.checked_in_at) : '',
      source: r.reg ? (r.reg.source === 'door' ? 'есікте' : 'онлайн') : '',
    });
  }

  for (const ws of [sum, all]) {
    ws.getRow(1).font = { bold: true };
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: ws.columns.length } };
  }

  const buf = await wb.xlsx.writeBuffer();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  a.download = `konferenciya-${hhmm(now).replace(':', '-')}.xlsx`;
  a.click();
  URL.revokeObjectURL(a.href);
}
