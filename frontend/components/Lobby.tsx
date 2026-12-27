'use client';

import { useEffect, useRef, useState } from 'react';
import { messageOf } from '@/lib/api';
import { plural } from '@/lib/tokens';
import { LIMITS, type Room } from '@/lib/types';
import type { RoomActions } from '@/lib/useRoom';
import { Avatar } from './Avatar';
import { ConfirmButton } from './ConfirmButton';

const IDEAS = [
  { label: 'General', value: 'General knowledge' },
  ...['Tamil Nadu', 'Space', 'Cricket', 'Movies', 'Food', 'Science', 'History'].map((value) => ({ label: value, value })),
];

export function Lobby({ room, me, act }: { room: Room; me: string | null; act: RoomActions['act'] }) {
  const people = room.presenter ? [room.presenter, ...room.players] : room.players;
  const owner = people.find((p) => p.id === room.ownerId);
  const isOwner = me === room.ownerId;
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="duo even lobby">
      <section className="panel team">
        <h1 className="sr-only">{room.teamName}, code {room.code}</h1>
        <Invite code={room.code} />
        <h2 className={error ? 'error' : undefined} role={error ? 'alert' : undefined}>{error ?? <><span className="team-name" title={room.teamName}>{room.teamName}</span><span className="team-size">{plural(room.players.length, 'player')} here</span></>}</h2>
        <ul className="people">
          {[...people].sort((a, b) => Number(b.id === room.ownerId) - Number(a.id === room.ownerId)).map((p) => (
            <li key={p.id} className={p.online ? '' : 'away'}>
              <Avatar avatar={p.avatar} size={56} />
              <b title={p.name}>{p.name}</b>
              <small>{!p.online ? 'Offline' : p.id === room.presenter?.id ? (p.id === me ? 'You present' : 'Presenter') : p.id === room.ownerId ? (p.id === me ? 'You, owner' : 'Owner') : p.id === me ? 'You' : 'Ready'}</small>
              {isOwner && p.id !== me && (
                <ConfirmButton label="×" ariaLabel={`Remove ${p.name}`} confirm="Remove?" className="kick"
                  onConfirm={() => act('DELETE', `/players/${p.id}`).catch((e) => setError(messageOf(e)))} />
              )}
            </li>
          ))}
        </ul>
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
      <div className="pair">
        <button className="btn" onClick={() => copy('code')}>{failed ? 'Copying is blocked' : copied === 'code' ? 'Code copied' : 'Copy code'}</button>
        <button className="btn" onClick={() => copy('link')}>{failed ? 'Read the code out' : copied === 'link' ? 'Link copied' : 'Copy link'}</button>
      </div>
    </div>
  );
}

function Settings({ room, act }: { room: Room; act: RoomActions['act'] }) {
  const [draft, setDraft] = useState({ category: room.category, rounds: room.rounds, minutes: room.roundSeconds / 60, presenting: Boolean(room.presenter) });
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
      presenting: next.presenting,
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
        <input id="category" value={draft.category} maxLength={LIMITS.categoryChars} autoComplete="off" placeholder="Type any topic, or pick one"
          onChange={(e) => change({ category: e.target.value })} />
      </div>
      <div className="ideas">
        {IDEAS.map(({ label, value }) => (
          <button key={value} type="button" aria-pressed={draft.category === value} onClick={() => change({ category: value })}>{label}</button>
        ))}
      </div>
      <div className="pair">
        <Slider id="rounds" label="Rounds" value={draft.rounds} text={String(draft.rounds)}
          min={LIMITS.minRounds} max={LIMITS.maxRounds} onChange={(rounds) => change({ rounds })} />
        <Slider id="minutes" label="Per round" value={draft.minutes} text={`${draft.minutes} min`}
          min={LIMITS.minMinutes} max={LIMITS.maxMinutes} onChange={(minutes) => change({ minutes })} />
      </div>
      <div className="submit">
        <p className={error ? 'error' : 'hint'} role={error ? 'alert' : undefined}>{error ?? (draft.presenting ? 'The others play. You watch the points.' : `Takes up to ${draft.rounds * draft.minutes} minutes.`)}</p>
        <div className="pair launch">
          <div className="tabs" role="group" aria-label="Your part">
            <button type="button" aria-pressed={!draft.presenting} onClick={() => change({ presenting: false })}>I play</button>
            <button type="button" aria-pressed={draft.presenting} onClick={() => change({ presenting: true })}>I present</button>
          </div>
          <button className="btn primary" disabled={busy}>{busy ? 'Starting' : 'Start game'}</button>
        </div>
      </div>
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
    <section className="panel waiting">
      <h2>Waiting for {ownerName ?? 'the owner'} to start</h2>
      <dl className="facts">
        <div><dt>Category</dt><dd>{room.category || 'Not chosen yet'}</dd></div>
        <div><dt>Rounds</dt><dd>{room.rounds}</dd></div>
        <div><dt>Per round</dt><dd>{room.roundSeconds / 60} min</dd></div>
      </dl>
      <Rules />
    </section>
  );
}

export function Rules() {
  return (
    <ul className="rules">
      <li>Never use the answer in your question.</li>
      <li>Every question costs tokens, right or wrong.</li>
      <li>Most solved wins, then fewest tokens.</li>
    </ul>
  );
}
