// Small helpers shared by the pages.

// Turkestan is UTC+5. Formatting by a fixed offset avoids depending on the phone's timezone database.
const OFFSET_MS = 5 * 60 * 60 * 1000;
export const GRACE_MS = 10 * 60 * 1000; // keep in sync with grace_period() in 002_functions.sql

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
