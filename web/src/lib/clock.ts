// The app's clock. Two corrections on top of the phone's own time:
//
// 1. Server time. Some phones run minutes fast or slow, and "Қазір" should switch for everyone at once.
//    A same-origin HEAD request returns the server's Date header; the difference is the offset.
//    (Same origin, so the browser lets us read the header; a request to Supabase would need CORS.)
//
// 2. Preview. "?now=2026-11-28T11:45" pretends the clock reads that time (Turkestan time, UTC+5),
//    so the leads can see the "now / next / past" marks before the day. The clock keeps running from
//    there. Remembered for the browser tab, so navigating between pages keeps it; "?now=off" ends it.
//    It only changes what the screen shows: booking rules still use the database's real time.

const PREVIEW_KEY = 'preview-now-offset';
let serverOffset = 0;
let previewOffset = 0;
const listeners = new Set<() => void>();

/** Milliseconds since 1970, corrected. Use instead of Date.now() for anything shown to guests. */
export const appNow = () => Date.now() + serverOffset + previewOffset;
export const isPreview = () => previewOffset !== 0;
export function onClockChange(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
const changed = () => listeners.forEach((fn) => fn());

function readPreview() {
  const param = new URLSearchParams(location.search).get('now');
  if (param === 'off') sessionStorage.removeItem(PREVIEW_KEY);
  else if (param) {
    const at = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(param) ? param : param + '+05:00');
    if (!Number.isNaN(at)) sessionStorage.setItem(PREVIEW_KEY, String(at - Date.now()));
  }
  previewOffset = Number(sessionStorage.getItem(PREVIEW_KEY) ?? 0) || 0;
}

export function endPreview() {
  sessionStorage.removeItem(PREVIEW_KEY);
  previewOffset = 0;
  changed();
}

async function syncWithServer() {
  try {
    const sent = Date.now();
    const res = await fetch(`${location.origin}/?clock=${sent}`, { method: 'HEAD', cache: 'no-store' });
    const received = Date.now();
    const server = Date.parse(res.headers.get('date') ?? '');
    if (Number.isNaN(server)) return;
    // The Date header has 1-second precision; the server stamped it roughly halfway through the round trip.
    const offset = server + 500 - (sent + received) / 2;
    if (Math.abs(offset) > 2000) {
      serverOffset = offset;
      changed();
    }
  } catch {
    // Offline or blocked: the phone's own clock is the best we have.
  }
}

readPreview();
syncWithServer();

// ---- "now / next / past" for anything with a start and an end ----

export type Phase = 'past' | 'now' | 'future';
export function phaseOf(start: string, end: string, now: number): Phase {
  if (now >= Date.parse(end)) return 'past';
  if (now >= Date.parse(start)) return 'now';
  return 'future';
}

/** "25 мин", "1 сағ 20 мин" until `start`; null if it's more than 2 hours away or already started. */
export function countdown(start: string, now: number): string | null {
  const min = Math.ceil((Date.parse(start) - now) / 60_000);
  if (min <= 0 || min > 120) return null;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h} сағ${m ? ` ${m} мин` : ''}` : `${m} мин`;
}
