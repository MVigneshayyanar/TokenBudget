import { API_URL } from './config';
import type { OpenRoom, Profile, Seat } from './types';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function request<T>(method: string, path: string, body?: unknown, token?: string, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api${path}`, {
      method,
      signal,
      headers: {
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Can’t reach the game server. Check your connection and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? 'Something went wrong. Try again.');
  return data as T;
}

export const createTeam = (profile: Profile, team: { isPublic: boolean; teamName?: string }) => request<Seat>('POST', '/rooms', { ...profile, ...team });
export const findTeam = (code: string) => request<{ code: string; status: string; teamName: string }>('GET', `/rooms/${code}`);
export const joinTeam = (code: string, profile: Profile) => request<Seat>('POST', `/rooms/${code}/players`, profile);

export const playSolo = (profile: Profile, device: string) => request<Seat>('POST', '/solo', { ...profile, device });
export const liveNow = () => request<{ players: number; rooms: OpenRoom[] }>('GET', '/live');

export const messageOf = (err: unknown) => (err instanceof Error ? err.message : 'Something went wrong. Try again.');
