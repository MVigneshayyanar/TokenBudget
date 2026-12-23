'use client';

import { useEffect, useRef, useState } from 'react';
import { messageOf } from '@/lib/api';
import { plural } from '@/lib/tokens';
import { LIMITS, type Room } from '@/lib/types';
import type { RoomActions } from '@/lib/useRoom';
import { Avatar } from './Avatar';
import { ConfirmButton } from './ConfirmButton';

const IDEAS = ['General knowledge', 'Tamil Nadu', 'Space', 'Cricket', 'Movies', 'Food', 'Science', 'History'];

export function Lobby({ room, me, act }: { room: Room; me: string | null; act: RoomActions['act'] }) {
  const owner = room.players.find((p) => p.id === room.ownerId);
  const isOwner = me === room.ownerId;
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="lobby">
      <section>
        <h1>Get your team in</h1>
        <Invite code={room.code} />
        <h2 className="people-title">{plural(room.players.length, 'player')} here</h2>
        <ul className="people">
          {[...room.players].sort((a, b) => Number(b.id === room.ownerId) - Number(a.id === room.ownerId)).map((p) => (
            <li key={p.id} className={p.online ? '' : 'away'}>
              <Avatar avatar={p.avatar} size={64} />
              <b>{p.name}</b>
              <small>{[p.id === me && 'You', p.id === room.ownerId && 'Owner', !p.online && 'Offline'].filter(Boolean).join(', ')}</small>
              {isOwner && p.id !== me && (
                <ConfirmButton label="Remove" ariaLabel={`Remove ${p.name}`} confirm="Remove?" className="link-btn"
                  onConfirm={() => act('DELETE', `/players/${p.id}`).catch((e) => setError(messageOf(e)))} />
              )}
            </li>
          ))}
        </ul>
        {error && <p className="error" role="alert">{error}</p>}
      </section>
      {isOwner ? <Settings room={room} act={act} /> : <Waiting room={room} ownerName={owner?.name} />}
    </div>
  );
}

function Invite({ code }: { code: string }) {
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [failed, setFailed] = useState(false);
  async function copy(what: 'code' | 'link') {
    try {
      await navigator.clipboard.writeText(what === 'code' ? code : `${location.origin}/join?code=${code}`);
      setFailed(false);
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setFailed(true);
    }
  }
  return (
    <div className="invite">
      <p className="code" aria-label={`Team code ${[...code].join(' ')}`}>
        {[...code].map((c, i) => <span key={i} aria-hidden="true" className={`chip t${(i % 5) + 1}`}>{c}</span>)}
      </p>
      <div className="row">
        <button className="btn" onClick={() => copy('code')}>{copied === 'code' ? 'Code copied' : 'Copy code'}</button>
        <button className="btn" onClick={() => copy('link')}>{copied === 'link' ? 'Link copied' : 'Copy invite link'}</button>
      </div>
      {failed && <p className="hint">This browser blocked copying. Read the code out instead.</p>}
    </div>
  );
}

function Settings({ room, act }: { room: Room; act: RoomActions['act'] }) {
  const [draft, setDraft] = useState({ category: room.category, rounds: room.rounds, minutes: room.roundSeconds / 60 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(room.error);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => setError(room.error), [room.error]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const save = (next: typeof draft) =>
    act('PATCH', '/settings', {
      ...(next.category.trim() ? { category: next.category.trim() } : {}),
      rounds: next.rounds,
      roundSeconds: next.minutes * 60,
    });
  // Shares changes with the team as the owner makes them, without a request per keystroke.
  function change(patch: Partial<typeof draft>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    setError(null);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => save(next).catch((e) => setError(messageOf(e))), 500);
  }
  async function start(event: React.FormEvent) {
    event.preventDefault();
    if (!draft.category.trim()) return setError('Type or pick a category first.');
    clearTimeout(timer.current);
    setBusy(true);
    try {
      await save(draft);
      await act('POST', '/start');
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel settings" onSubmit={start} noValidate>
      <h2>Set up the game</h2>
      <div className="field">
        <label htmlFor="category">Category</label>
        <input id="category" value={draft.category} maxLength={LIMITS.categoryChars} autoComplete="off"
          onChange={(e) => change({ category: e.target.value })} aria-describedby="category-hint" />
        <p id="category-hint" className="hint">Anything you like. Gemini picks the answers.</p>
        <div className="ideas">
          {IDEAS.map((idea) => (
            <button key={idea} type="button" aria-pressed={draft.category === idea} onClick={() => change({ category: idea })}>{idea}</button>
          ))}
        </div>
      </div>
      <Slider id="rounds" label="Rounds" value={draft.rounds} text={String(draft.rounds)}
        min={LIMITS.minRounds} max={LIMITS.maxRounds} onChange={(rounds) => change({ rounds })} />
      <Slider id="minutes" label="Time for each round" value={draft.minutes} text={`${draft.minutes} min`}
        min={LIMITS.minMinutes} max={LIMITS.maxMinutes} onChange={(minutes) => change({ minutes })} />
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary" disabled={busy}>{busy ? 'Starting' : 'Start game'}</button>
      <p className="hint">Takes up to {draft.rounds * draft.minutes} minutes. Rounds end early once everyone has solved it.</p>
    </form>
  );
}

function Slider({ id, label, text, value, min, max, onChange }: {
  id: string; label: string; text: string; value: number; min: number; max: number; onChange: (v: number) => void;
}) {
  return (
    <div className="field slider">
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{text}</output>
      <input id={id} type="range" min={min} max={max} value={value} aria-valuetext={text} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

function Waiting({ room, ownerName }: { room: Room; ownerName?: string }) {
  return (
    <section className="panel settings">
      <h2>Waiting for {ownerName ?? 'the owner'} to start</h2>
      <dl className="facts">
        <div><dt>Category</dt><dd>{room.category || 'Not chosen yet'}</dd></div>
        <div><dt>Rounds</dt><dd>{room.rounds}</dd></div>
        <div><dt>Time for each round</dt><dd>{room.roundSeconds / 60} min</dd></div>
      </dl>
      <Rules />
    </section>
  );
}

export function Rules() {
  return (
    <ul className="rules">
      <li>You see the answer. Ask the AI a question that gets it, without using the answer.</li>
      <li>Every question you send costs tokens, right or wrong.</li>
      <li>Most rounds solved wins. A tie goes to fewer tokens.</li>
    </ul>
  );
}
