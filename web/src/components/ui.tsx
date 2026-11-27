// Shared building blocks. Large tap targets and text: many guests will be on older phones.

import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';

// ---------------------------------------------------------------------------
// Hero: espresso ground (from the logo), a gold-foil "5", the conference name. Enters once on load.

export function Hero({ big = false, children }: { big?: boolean; children?: ReactNode }) {
  return (
    <header className="hero-ground relative overflow-hidden text-white">
      <div className={`relative mx-auto max-w-md px-5 pt-[max(1.25rem,env(safe-area-inset-top))] ${big ? 'pb-10' : 'pb-6'}`}>
        <div className="flex items-start justify-between gap-4">
          <div className="enter min-w-0 flex-1 pt-1">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-300">28 қараша · Түркістан</p>
            <p className="mt-3 font-display text-base font-semibold leading-tight">
              «Ынтымақтастықтан өзгеріске»
            </p>
            <p className="mt-1.5 text-sm leading-snug text-white/75">І аймақтық ғылыми-тәжірибелік конференция</p>
          </div>
          <Numeral big={big} />
        </div>
        {children && <div className="enter mt-7">{children}</div>}
      </div>
    </header>
  );
}

function Numeral({ big }: { big: boolean }) {
  return (
    <div className="numeral-enter shrink-0 text-right" aria-label="Мектепке 5 жыл">
      <p aria-hidden className={`foil font-display font-extrabold leading-[0.8] ${big ? 'text-[100px]' : 'text-[76px]'}`}>
        5
      </p>
      <p aria-hidden className="mt-1 font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-gold-300">
        жыл
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-3xl bg-white p-5 shadow-[0_1px_2px_rgb(43_21_8/0.04)] ring-1 ring-line ${className}`}>{children}</div>;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  busy?: boolean;
};

// One button pair: gold (the one main action on a screen) and outline (everything else).
const variants = {
  primary: 'foil-bg text-ink shadow-[0_6px_16px_-6px_rgb(200_150_31/0.7)] hover:brightness-[1.04] disabled:opacity-60',
  secondary: 'bg-white text-ink ring-1 ring-line hover:ring-gold-500',
  ghost: 'text-bronze-700 hover:bg-bronze-900/5',
  danger: 'bg-white text-red-700 ring-1 ring-red-200 hover:ring-red-400',
};

export function Button({ variant = 'primary', busy, className = '', children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || busy}
      className={`tap min-h-13 cursor-pointer rounded-2xl px-5 py-3.5 text-base font-semibold disabled:cursor-not-allowed ${variants[variant]} ${className}`}
    >
      {busy ? (
        <span className="inline-flex items-center gap-2">
          <span className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden />
          Күте тұрыңыз…
        </span>
      ) : (
        children
      )}
    </button>
  );
}

export function ErrorText({ text }: { text: string }) {
  return text ? (
    <p role="alert" className="mt-2 flex items-start gap-1.5 text-sm font-medium text-red-700">
      <Icon name="alert" className="mt-0.5 size-4 shrink-0" />
      {text}
    </p>
  ) : null;
}

export function Field({
  label,
  hint,
  id,
  ...rest
}: { label: string; hint?: string; id: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={id} className="block font-semibold text-ink">
        {label}
      </label>
      {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
      <input
        id={id}
        {...rest}
        className="mt-3 w-full rounded-2xl border border-line bg-ivory px-4 py-3.5 text-xl tracking-wide text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-muted/60 focus:border-gold-500 focus:bg-white focus:ring-4 focus:ring-gold-400/25"
      />
    </div>
  );
}

// Seats bar: green while plenty, amber when few, red when full. Words carry the meaning, not only colour.
export function Seats({ free, capacity }: { free: number; capacity: number }) {
  const pct = capacity ? Math.min(100, ((capacity - free) / capacity) * 100) : 100;
  const few = free <= Math.max(3, capacity * 0.15);
  const tone = free <= 0 ? 'bg-red-500' : few ? 'bg-amber-500' : 'bg-leaf-500';
  const text = free <= 0 ? 'text-red-700' : few ? 'text-amber-700' : 'text-leaf-700';
  return (
    <div className="flex items-center gap-3">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-bronze-900/8">
        <div className={`h-full rounded-full ${tone} transition-[width] duration-500`} style={{ width: `${pct}%` }} />
      </div>
      <span className={`shrink-0 text-sm font-semibold tabular-nums ${text}`}>
        {free <= 0 ? 'Орын жоқ' : `${free} / ${capacity} бос`}
      </span>
    </div>
  );
}

export function Spinner({ label = 'Жүктелуде…' }: { label?: string }) {
  return (
    <div className="hero-ground flex min-h-dvh flex-col items-center justify-center gap-5 px-6 text-center text-white" role="status">
      <p aria-hidden className="foil font-display text-7xl font-extrabold">
        5
      </p>
      <p className="text-white/80">{label}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Icons: inline SVG (Lucide shapes), never emoji. Decorative unless given a label.

const paths: Record<string, ReactNode> = {
  check: <path d="M20 6 9 17l-5-5" />,
  x: (
    <>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </>
  ),
  pin: (
    <>
      <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
      <circle cx="12" cy="10" r="3" />
    </>
  ),
  users: (
    <>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </>
  ),
  mic: (
    <>
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <path d="M12 19v3" />
    </>
  ),
  scan: (
    <>
      <path d="M3 7V5a2 2 0 0 1 2-2h2" />
      <path d="M17 3h2a2 2 0 0 1 2 2v2" />
      <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
      <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
      <rect x="7" y="7" width="10" height="10" rx="1" />
    </>
  ),
  alert: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </>
  ),
  left: (
    <>
      <path d="m12 19-7-7 7-7" />
      <path d="M19 12H5" />
    </>
  ),
  right: <path d="m9 18 6-6-6-6" />,
  home: (
    <>
      <path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8" />
      <path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </>
  ),
  grid: (
    <>
      <rect width="7" height="7" x="3" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="3" rx="1" />
      <rect width="7" height="7" x="14" y="14" rx="1" />
      <rect width="7" height="7" x="3" y="14" rx="1" />
    </>
  ),
  star: (
    <path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z" />
  ),
};

export type IconName = keyof typeof paths;

export function Icon({ name, className = 'size-5', label }: { name: IconName; className?: string; label?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
    >
      {paths[name]}
    </svg>
  );
}

/** Green "ҚАЗІР" chip with a pulsing dot. */
export function LiveBadge({ dark = false, label = 'Қазір' }: { dark?: boolean; label?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
        dark ? 'bg-leaf-400 text-ink' : 'bg-leaf-700 text-white'
      }`}
    >
      <span aria-hidden className="live-dot relative size-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}
