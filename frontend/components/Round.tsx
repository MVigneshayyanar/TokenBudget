'use client';

import { useEffect, useRef, useState } from 'react';
import { messageOf } from '@/lib/api';
import { pieces, plural } from '@/lib/tokens';
import { LIMITS, type Attempt, type Room } from '@/lib/types';
import type { RoomActions } from '@/lib/useRoom';
import { Chips } from './Chips';
import { ConfirmButton } from './ConfirmButton';
import { Standings } from './Standings';
import { clock, useCountdown } from './useCountdown';

const VERDICT: Record<Attempt['outcome'], string> = {
  solved: 'It’s a match',
  wrong: 'No match',
  hedged: 'No match: the AI listed several answers',
  empty: 'The AI said nothing',
};

export function Round({ room, me, attempts, clockOffset, act, submit }: {
  room: Room; me: string | null; attempts: Attempt[]; clockOffset: number;
} & RoomActions) {
  const round = room.round!;
  const left = useCountdown(round.endsAt, clockOffset);
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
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

  async function send(event: React.FormEvent) {
    event.preventDefault();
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
    <div className="play">
      <section className="round">
        <header className="round-bar">
          <p>Round {round.number} of {room.rounds}<span>{room.category}</span></p>
          <p className={`timer${left <= 10 ? ' low' : ''}`} role="timer" aria-label="Time left">{clock(left)}</p>
        </header>
        <div className="time-track" aria-hidden="true"><span style={{ transform: `scaleX(${Math.min(1, left / room.roundSeconds)})` }} /></div>
        <p className="target-label">Make the AI say</p>
        <h1 className="target">{round.answer}</h1>

        {open || busy ? (
          <form onSubmit={send} className="composer">
            <label htmlFor="prompt">Your question, as short as you dare</label>
            <div className="row">
              <input id="prompt" ref={input} value={prompt} maxLength={LIMITS.promptChars} autoComplete="off" autoCapitalize="off" spellCheck={false}
                enterKeyHint="send" onChange={(e) => { setPrompt(e.target.value); setError(null); }} aria-describedby="estimate" />
              <button className="btn primary" disabled={busy || !prompt.trim()}>{busy ? 'Asking' : 'Ask the AI'}</button>
            </div>
            <div className="preview" id="estimate">
              {estimate > 0 ? <><Chips text={prompt} /><span className="hint">about {plural(estimate, 'token')}</span></>
                : <span className="hint">Your words show up here as tokens. {plural(triesLeft, 'try', 'tries')} left.</span>}
            </div>
            {error && <p className="error" role="alert">{error}</p>}
          </form>
        ) : (
          <p className={`notice${solved ? ' good' : ''}`}>
            {solved ? `Solved for ${plural(spent, 'token')}. Waiting for the others.`
              : left === 0 ? 'Time’s up. Waiting for the last replies.'
              : 'You’re out of tries for this round.'}
          </p>
        )}

        <ol className="attempts" aria-live="polite">
          {[...attempts].reverse().map((a) => (
            <li key={a.id} className={a.solved ? 'good' : ''}>
              <div className="attempt-top"><Chips text={a.prompt} /><b className="cost">{plural(a.tokens, 'token')}</b></div>
              <p className="reply"><span>AI: </span>{a.reply || '(no reply)'}</p>
              <p className="verdict">{VERDICT[a.outcome]}</p>
            </li>
          ))}
        </ol>
      </section>
      <aside>
        <Standings room={room} me={me} title="Live points" />
        {me === room.ownerId && (
          <ConfirmButton label="End round now" confirm="End it for everyone?" onConfirm={() => act('POST', '/end-round').catch((e) => setError(messageOf(e)))} />
        )}
      </aside>
    </div>
  );
}
