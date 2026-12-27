'use client';

import { useEffect, useRef, useState } from 'react';
import { messageOf } from '@/lib/api';
import { pieces, plural } from '@/lib/tokens';
import { LIMITS, type Attempt, type Room } from '@/lib/types';
import type { RoomActions } from '@/lib/useRoom';
import { Replies } from './Replies';
import { SoloProgress } from './Solo';
import { Standings } from './Standings';
import { clock, useCountdown } from './useCountdown';

export function Round({ room, me, attempts, clockOffset, submit }: {
  room: Room; me: string | null; attempts: Attempt[]; clockOffset: number;
} & Pick<RoomActions, 'submit'>) {
  const round = room.round!;
  const left = useCountdown(round.endsAt, clockOffset);
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const solved = attempts.some((a) => a.solved);
  const triesLeft = LIMITS.attemptsPerRound - attempts.length;
  const open = left > 0 && !solved && triesLeft > 0;
  const spent = attempts.reduce((sum, a) => sum + a.tokens, 0);
  const estimate = pieces(prompt).length;

  useEffect(() => {
    setPrompt('');
    setError(null);
    input.current?.focus();
  }, [round.number]);

  async function send() {
    if (!prompt.trim() || busy || !open) return;
    setBusy(true);
    setError(null);
    try {
      const result = await submit(prompt);
      if (!result.solved) input.current?.select();
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
      input.current?.focus();
    }
  }

  return (
    <div className="duo play" style={{ '--rows': room.solo ? room.rounds : room.players.length } as React.CSSProperties}>
      <section className="panel round">
        <RoundBar left={`Round ${round.number} of ${room.rounds}`} category={room.category}>
          <span className={`timer${left <= 10 ? ' low' : ''}`} role="timer" aria-label="Time left">{clock(left)}</span>
        </RoundBar>
        <div className="time-track" aria-hidden="true"><span style={{ transform: `scaleX(${Math.min(1, left / room.roundSeconds)})` }} /></div>
        <div className="target-zone">
          <p className="hint">Make the AI say</p>
          <h1 className={`target${round.answer.length > 16 ? ' long' : ''}`}>{round.answer}</h1>
        </div>

        {/* The box and the message that replaces it share one slot of a fixed height, so nothing around them moves. */}
        <div className="turn">
        {open || busy ? (
          <form className="composer" onSubmit={(e) => { e.preventDefault(); void send(); }}>
            <label htmlFor="prompt" className="sr-only">Your question</label>
            <div className="ask">
              <textarea id="prompt" ref={input} rows={2} value={prompt} maxLength={LIMITS.promptChars} autoComplete="off" autoCapitalize="off" spellCheck={false}
                enterKeyHint="send" placeholder="Your question" aria-describedby="estimate" aria-invalid={error !== null}
                onChange={(e) => { setPrompt(e.target.value.replace(/\s*\n\s*/g, ' ')); setError(null); }}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} />
              <div className="ask-foot">
                <p id="estimate">
                  {estimate > 0 && <b>About {plural(estimate, 'token')}</b>}
                  <span className="hint">{plural(triesLeft, 'try', 'tries')} left</span>
                </p>
                <button className="btn primary" disabled={busy || !prompt.trim()}>{busy ? 'Asking' : 'Ask the AI'}</button>
              </div>
            </div>
          </form>
        ) : (
          <div className={`notice${solved ? ' good' : ''}`} role="status">
            <b>{solved ? `Solved for ${plural(spent, 'token')}` : left === 0 ? 'Time’s up' : 'Out of tries'}</b>
            <span>{left === 0 && !solved ? 'Waiting for the last replies.' : room.solo ? 'One moment.' : 'Waiting for the others.'}</span>
          </div>
        )}
        </div>
        <Replies room={room} me={me} latest={attempts.at(-1)} error={error} />
      </section>
      {room.solo ? <SoloProgress room={room} /> : <Standings room={room} me={me} title="Live points" />}
    </div>
  );
}

/** Three equal parts, so the category stays centred whatever sits either side. */
export function RoundBar({ left, category, children }: { left: string; category: string; children: React.ReactNode }) {
  return (
    <header className="round-bar">
      <span>{left}</span>
      <span className="round-topic" title={category}>{category}</span>
      {children}
    </header>
  );
}
