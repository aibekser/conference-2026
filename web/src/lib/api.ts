// Thin typed wrappers around the database functions in supabase/002_functions.sql.
// The browser never writes to tables: every action is one of these RPC calls.

import { createClient } from '@supabase/supabase-js';

// Both values are public by design (they ship to every browser). Security lives in the database.
const SUPABASE_URL = 'https://ikxvxqmiylmyhlafuprs.supabase.co';
const SUPABASE_KEY = 'sb_publishable_06i1iuX4U1Az5ZX-cecjvg_5MLfhwAT';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

export type Section = {
  id: string;
  theme_no: number;
  theme_title: string;
  moderator: string | null;
  room: string;
  capacity: number;
  starts_at: string;
  ends_at: string;
  is_cancelled: boolean;
  sort: number;
};
export type Talk = { section_id: string; topic: string | null; speaker: string | null; sort: number };
export type OpenEvent = {
  id: number;
  starts_at: string;
  ends_at: string;
  title: string;
  place: string | null;
  details: string | null;
  is_sections_slot: boolean;
  sort: number;
};
export type Stat = { section_id: string; capacity: number; taken: number; checked_in: number };
export type Program = { sections: Section[]; talks: Talk[]; events: OpenEvent[] };

export type RegistrationState = 'booked' | 'checked_in' | 'missed';
export type GuestState = {
  id: string;
  full_name: string;
  role: 'moderator' | 'speaker' | null;
  role_section_id: string | null;
  registration: { section_id: string; source: 'online' | 'door'; state: RegistrationState } | null;
};

export type BookCode = 'booked' | 'switched' | 'already' | 'full' | 'closed' | 'cancelled' | 'has_role' | 'not_found';
export type CancelCode = 'cancelled' | 'nothing' | 'checked_in';
export type CheckInCode =
  | 'checked_in' | 'already' | 'full' | 'too_early' | 'ended' | 'cancelled' | 'has_role' | 'bad_qr' | 'not_found';
export type Result<C> = { ok: boolean; code: C; section_id?: string };

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

async function select<T>(table: string, columns: string): Promise<T[]> {
  const { data, error } = await supabase.from(table).select(columns).order('sort');
  if (error) throw new Error(error.message);
  return data as T[];
}

export const api = {
  findGuest: (phone: string) => rpc<{ id: string; full_name: string }[]>('find_guest', { p_phone: phone }),
  createWalkin: (name: string, phone: string) => rpc<string>('create_walkin', { p_name: name, p_phone: phone }),
  guestState: (guestId: string) => rpc<GuestState | null>('guest_state', { p_guest_id: guestId }),
  book: (guestId: string, sectionId: string) =>
    rpc<Result<BookCode>>('book_section', { p_guest_id: guestId, p_section_id: sectionId }),
  cancel: (guestId: string) => rpc<Result<CancelCode>>('cancel_registration', { p_guest_id: guestId }),
  checkIn: (guestId: string, token: string) =>
    rpc<Result<CheckInCode>>('check_in', { p_guest_id: guestId, p_token: token }),
  stats: () => rpc<Stat[]>('section_stats'),
  program: async (): Promise<Program> => {
    const [sections, talks, events] = await Promise.all([
      select<Section>('sections', 'id,theme_no,theme_title,moderator,room,capacity,starts_at,ends_at,is_cancelled,sort'),
      select<Talk>('talks', 'section_id,topic,speaker,sort'),
      select<OpenEvent>('open_events', '*'),
    ]);
    return { sections, talks, events };
  },
};
