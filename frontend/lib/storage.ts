import type { Profile, Seat } from './types';

// Storage throws in some private modes; the game still works for the current visit.
function read<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
}
function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    memory.set(key, value);
  }
}
const memory = new Map<string, unknown>();

const seatKey = (code: string) => `tb:seat:${code}`;
export const getSeat = (code: string) => read<Seat>(seatKey(code)) ?? (memory.get(seatKey(code)) as Seat | undefined) ?? null;
export const saveSeat = (seat: Seat) => {
  write(seatKey(seat.code), seat);
  write('tb:last', seat.code);
};
export const dropSeat = (code: string) => {
  write(seatKey(code), null);
  if (lastTeam() === code) write('tb:last', null);
};
// The solo game changes at midnight in India. The server decides; this only picks the right words on the home page.
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
export const saveSolo = (seat: Seat) => {
  write(seatKey(seat.code), seat);
  write('tb:solo', { day: today(), code: seat.code });
};
export const soloToday = () => {
  const saved = read<{ day: string; code: string }>('tb:solo');
  return saved?.day === today() && getSeat(saved.code) ? saved.code : null;
};
/** A secret kept on this device, so its solo game is found again and is limited to one a day. */
export function deviceKey() {
  const saved = read<string>('tb:device') ?? (memory.get('tb:device') as string | undefined);
  if (saved) return saved;
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const key = btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  write('tb:device', key);
  return key;
}
export const lastTeam = () => read<string>('tb:last');
export const getProfile = () => read<Profile>('tb:profile');
export const saveProfile = (profile: Profile) => write('tb:profile', profile);
