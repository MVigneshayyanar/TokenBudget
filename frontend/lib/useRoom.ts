'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, messageOf, request } from './api';
import { dropSeat, getSeat } from './storage';
import type { Attempt, Room, Seat } from './types';

interface State {
  room: Room;
  attempts: Attempt[];
  demo: boolean;
}

const ACTIVE_MS = 1200;
const IDLE_MS = 3000;
/** Must stay well under the server's 15 second presence window. */
const HIDDEN_MS = 5000;
/** When a deadline has passed but the server has not moved on yet. */
const DUE_MS = 500;

/** How long to wait before asking again. Deadlines are met on the dot rather than up to a second late. */
function nextDelay(room: Room | undefined) {
  if (document.hidden) return HIDDEN_MS;
  if (!room) return IDLE_MS;
  const usual = room.status === 'finished' ? IDLE_MS : ACTIVE_MS;
  const deadline = room.round?.endsAt ?? room.nextAt;
  if (deadline === null) return usual;
  const left = deadline - room.now + 100;
  return left <= 100 ? DUE_MS : Math.min(left, usual);
}

/** Live view of one team: loads it, keeps checking for changes, and sends this player's actions. */
export function useRoom(code: string) {
  const [seat, setSeat] = useState<Seat | null>(null);
  const [state, setState] = useState<State | null>(null);
  const [online, setOnline] = useState(true);
  const [ended, setEnded] = useState<'no-seat' | 'removed' | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Server clock minus this device's clock, so every countdown agrees. */
  const [clockOffset, setClockOffset] = useState(0);
  const refresh = useRef<() => void>(() => {});
  const leaving = useRef(false);

  useEffect(() => {
    const mine = getSeat(code);
    if (!mine) {
      setEnded('no-seat');
      return;
    }
    setSeat(mine);
    let timer: ReturnType<typeof setTimeout>;
    let closed = false;
    let running = false;
    let again = false;

    const poll = async () => {
      clearTimeout(timer);
      if (closed || leaving.current) return;
      if (running) {
        again = true; // Something changed while a check was in flight, so check once more after it.
        return;
      }
      running = true;
      let room: Room | undefined;
      try {
        const next = await request<State>('GET', `/rooms/${code}/state`, undefined, mine.token, AbortSignal.timeout(12_000));
        if (closed || leaving.current) return;
        room = next.room;
        const offset = room.now - Date.now();
        // Ignore ordinary network jitter, which would make the countdown stutter.
        setClockOffset((prev) => (Math.abs(prev - offset) > 400 ? offset : prev));
        setState(next);
        setError(null);
        setOnline(true);
      } catch (err) {
        if (closed || leaving.current) return;
        if (err instanceof ApiError && err.status === 401) {
          dropSeat(code);
          setEnded('removed');
          closed = true;
          return;
        }
        setError(messageOf(err));
        setOnline(false);
      } finally {
        running = false;
      }
      timer = setTimeout(poll, again ? 0 : nextDelay(room));
      again = false;
    };
    const onVisible = () => void (document.hidden || poll());

    refresh.current = () => void poll();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    void poll();

    return () => {
      closed = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
    };
  }, [code]);

  const act = useCallback(
    async <T,>(method: string, path: string, body?: unknown) => {
      try {
        return await request<T>(method, `/rooms/${code}${path}`, body, seat?.token);
      } finally {
        refresh.current();
      }
    },
    [code, seat],
  );

  const sentIn = state?.room.currentRound;
  const submit = useCallback(
    async (prompt: string) => {
      const attempt = await act<Attempt>('POST', '/attempts', { prompt });
      setState((prev) =>
        // A check or a new round may have landed while the question was running.
        !prev || prev.room.currentRound !== sentIn || prev.attempts.some((a) => a.id === attempt.id)
          ? prev
          : { ...prev, attempts: [...prev.attempts, attempt] },
      );
      return attempt;
    },
    [act, sentIn],
  );

  const leave = useCallback(async () => {
    leaving.current = true;
    await act('POST', '/leave').catch(() => {});
    dropSeat(code);
  }, [act, code]);

  return { state, me: seat?.playerId ?? null, online, ended, error, clockOffset, act, submit, leave };
}
export type RoomActions = Pick<ReturnType<typeof useRoom>, 'act' | 'submit'>;
