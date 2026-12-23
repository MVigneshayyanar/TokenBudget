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
export const lastTeam = () => read<string>('tb:last');
export const getProfile = () => read<Profile>('tb:profile');
export const saveProfile = (profile: Profile) => write('tb:profile', profile);
