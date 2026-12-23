'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { ApiError, messageOf, request } from './api';
import { API_URL } from './config';
import { dropSeat, getSeat } from './storage';
import type { Attempt, Room, Seat } from './types';

interface State {
  room: Room;
  attempts: Attempt[];
  demo: boolean;
}

/** Live view of one team: loads it, keeps it in sync, and sends this player's actions. */
export function useRoom(code: string) {
  const [seat, setSeat] = useState<Seat | null>(null);
  const [state, setState] = useState<State | null>(null);
  const [online, setOnline] = useState(true);
  const [ended, setEnded] = useState<'no-seat' | 'removed' | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** Server clock minus this device's clock, so every countdown agrees. */
  const [clockOffset, setClockOffset] = useState(0);
  const leaving = useRef(false);

  const applyRoom = useCallback((room: Room) => {
    setClockOffset(room.now - Date.now());
    setState((prev) => {
      if (!prev) return prev;
      if (room.now < prev.room.now) return prev;
      const sameRound = room.gameNo === prev.room.gameNo && room.currentRound === prev.room.currentRound;
      return { ...prev, room, attempts: sameRound ? prev.attempts : [] };
    });
  }, []);

  useEffect(() => {
    const mine = getSeat(code);
    if (!mine) {
      setEnded('no-seat');
      return;
    }
    setSeat(mine);
    let retry: ReturnType<typeof setTimeout>;
    let closed = false;

    const gone = () => {
      if (closed || leaving.current) return;
      dropSeat(code);
      setEnded('removed');
      socket.disconnect();
    };
    const load = async () => {
      try {
        const next = await request<State>('GET', `/rooms/${code}/state`, undefined, mine.token);
        if (closed) return;
        setClockOffset(next.room.now - Date.now());
        setState(next);
        setError(null);
      } catch (err) {
        if (closed) return;
        if (err instanceof ApiError && err.status === 401) gone();
        else {
          setError(messageOf(err));
          clearTimeout(retry);
          retry = setTimeout(load, 3000);
        }
      }
    };

    const socket: Socket = io(API_URL, { auth: { code, token: mine.token }, reconnectionDelayMax: 4000 });
    socket.on('connect', () => {
      setOnline(true);
      void load(); // Catches up on anything missed while disconnected.
    });
    socket.on('disconnect', () => setOnline(false));
    socket.on('connect_error', (err) => {
      setOnline(false);
      if (err.message === 'unauthorized') gone();
      else if (!socket.active) setTimeout(() => !closed && socket.connect(), 2000);
    });
    socket.on('room', applyRoom);
    socket.on('removed', gone);
    void load();

    return () => {
      closed = true;
      clearTimeout(retry);
      socket.disconnect();
    };
  }, [code, applyRoom]);

  const act = useCallback(
    <T,>(method: string, path: string, body?: unknown) => request<T>(method, `/rooms/${code}${path}`, body, seat?.token),
    [code, seat],
  );

  const sentIn = state?.room.currentRound;
  const submit = useCallback(
    async (prompt: string) => {
      const attempt = await act<Attempt>('POST', '/attempts', { prompt });
      setState((prev) =>
        // A reload or a new round may have landed while the prompt was running.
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
