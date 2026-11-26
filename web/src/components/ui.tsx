// Shared building blocks. Large tap targets and text: many guests will be on older phones.

import type { ButtonHTMLAttributes, ReactNode } from 'react';

export function Header() {
  return (
    <header className="bg-sky-950 px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))] text-white">
      <div className="mx-auto max-w-md">
        <p className="text-xs font-semibold uppercase tracking-wider text-sky-300">28 қараша · Түркістан</p>
        <p className="mt-1 text-[15px] font-semibold leading-snug">
          «Ынтымақтастықтан өзгеріске» І аймақтық ғылыми-тәжірибелік конференция
        </p>
      </div>
    </header>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200 ${className}`}>{children}</div>;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  busy?: boolean;
};

const variants = {
  primary: 'bg-sky-800 text-white hover:bg-sky-900 disabled:bg-slate-300',
  secondary: 'bg-white text-slate-900 ring-1 ring-slate-300 hover:bg-slate-50',
  ghost: 'text-sky-800 hover:bg-sky-50',
  danger: 'bg-white text-red-700 ring-1 ring-red-200 hover:bg-red-50',
};

export function Button({ variant = 'primary', busy, className = '', children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || busy}
      className={`min-h-12 rounded-xl px-4 py-3 text-base font-semibold transition active:scale-[0.99] disabled:cursor-not-allowed ${variants[variant]} ${className}`}
    >
      {busy ? 'Күте тұрыңыз…' : children}
    </button>
  );
}

export function ErrorText({ text }: { text: string }) {
  return text ? (
    <p role="alert" className="mt-2 text-sm font-medium text-red-700">
      {text}
    </p>
  ) : null;
}

// Seats bar: green while plenty, amber when few, red when full.
export function Seats({ free, capacity }: { free: number; capacity: number }) {
  const pct = capacity ? Math.min(100, ((capacity - free) / capacity) * 100) : 100;
  const tone = free <= 0 ? 'bg-red-500' : free <= Math.max(3, capacity * 0.15) ? 'bg-amber-500' : 'bg-emerald-500';
  const text = free <= 0 ? 'text-red-700' : free <= Math.max(3, capacity * 0.15) ? 'text-amber-700' : 'text-emerald-700';
  return (
    <div className="flex items-center gap-3">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
        <div className={`h-full ${tone}`} style={{ width: `${pct}%` }} />
      </div>
      <span className={`shrink-0 text-sm font-semibold tabular-nums ${text}`}>
        {free <= 0 ? 'Орын жоқ' : `${free} / ${capacity} бос`}
      </span>
    </div>
  );
}

export function Spinner({ label = 'Жүктелуде…' }: { label?: string }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 text-slate-500" role="status">
      {label}
    </div>
  );
}
