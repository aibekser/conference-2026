// Small helpers shared by the pages.

// Turkestan is UTC+5. Formatting by a fixed offset avoids depending on the phone's timezone database.
const OFFSET_MS = 5 * 60 * 60 * 1000;

export function hhmm(iso: string | number): string {
  const d = new Date((typeof iso === 'number' ? iso : Date.parse(iso)) + OFFSET_MS);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

// "Ғабитова Толқын Шәкенқызы" -> "Мохира" (lists are "Surname Name Patronymic")
export function firstName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts[1] ?? parts[0];
}

export function digits(phone: string): string {
  return phone.replace(/\D/g, '');
}

// Who is using this phone. Stored in the browser; recovered by phone number if lost.
const GUEST_KEY = 'conf2026.guest';
export const guestStore = {
  get: () => localStorage.getItem(GUEST_KEY),
  set: (id: string) => localStorage.setItem(GUEST_KEY, id),
  clear: () => localStorage.removeItem(GUEST_KEY),
};

// Tiny router: three screens don't need a routing library.
export function navigate(path: string) {
  history.pushState(null, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo(0, 0); // a new page starts at its top
}

export function pluralFree(n: number): string {
  return n <= 0 ? 'Орын жоқ' : `${n} бос орын`;
}

// Two sections are not numbered: the online one and the poster session (Спорт зал).
const special: Record<string, { name: string; short: string }> = {
  online: { name: 'Онлайн секция', short: 'Онлайн' },
  poster: { name: 'Постерлық сессия', short: 'Постер' },
};
/** "1.1 секция", "Онлайн секция", "Постерлық сессия" */
export const sectionName = (id: string) => special[id]?.name ?? `${id} секция`;
/** "1.1", "Онлайн", "Постер" */
export const sectionShort = (id: string) => special[id]?.short ?? id;
/** Theme chips and headings: 1..5 are numbered themes; 0 = online, 9 = poster session. */
export const themeLabel = (no: number) => (no === 0 ? 'Онлайн' : no === 9 ? 'Постер' : `${no}-бағыт`);
export const isNumberedTheme = (no: number) => no >= 1 && no <= 8;
