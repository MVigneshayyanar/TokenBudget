'use client';

import { useRef } from 'react';
import { plural } from '@/lib/tokens';
import type { Attempt, Room } from '@/lib/types';
import { Avatar } from './Avatar';

const VERDICT: Record<Attempt['outcome'], string> = {
  solved: 'It’s a match',
  wrong: 'No match',
  hedged: 'No match, too many answers',
  empty: 'No reply',
};

/**
 * The AI's newest reply to you, or why your question was refused, in a slot that is always there.
 * What it told everyone else opens on top, so the game never has to make room for it.
 */
export function Replies({ room, me, latest, error }: { room: Room; me: string | null; latest: Attempt | undefined; error: string | null }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const others = room.replies.filter((r) => r.playerId === null || r.playerId !== me);
  const close = () => dialog.current?.close();
  return (
    <div className="last">
      <div className="reply" aria-live="polite">
        {error ? <p className="reply-note error">{error}</p>
          : latest ? (
            <ul className="attempts" aria-label="The AI’s reply to you">
              <li key={latest.id} className={latest.solved ? 'good' : ''}>
                <p><span>AI: </span>{latest.reply || '(no reply)'}</p>
                <b>{plural(latest.tokens, 'token')}</b>
                <small className="verdict">{VERDICT[latest.outcome]}</small>
              </li>
            </ul>
          ) : <p className="reply-note">The AI’s reply shows here.</p>}
      </div>
      <button type="button" className="btn quiet" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>Others’ AI answers ({others.length})</button>
      {/* A press on the dialog itself, not its content, is a press on the backdrop. */}
      <dialog ref={dialog} className="others" aria-labelledby="others-title" onClick={(e) => e.target === e.currentTarget && close()}>
        <div className="panel">
          <header className="panel-head">
            <h2 id="others-title">What the AI told others</h2>
            <button type="button" className="btn quiet" onClick={close}>Close</button>
          </header>
          {others.length === 0 ? (
            <p className="reply-note">{room.solo ? 'Replies show here once several people got the same one today.' : 'Nobody else has asked yet.'}</p>
          ) : (
            <ul className="attempts" tabIndex={0} aria-label="What the AI told others">
              {others.map((r) => (
                <li key={r.id} className={r.solved ? 'good' : ''}>
                  <span className="who">
                    {r.avatar && <Avatar avatar={r.avatar} size={36} />}
                    <span><small>{r.name ?? plural(r.people, 'person', 'people')}</small><b>{r.reply || '(no reply)'}</b></span>
                  </span>
                  <small>{r.solved ? 'Match' : 'No match'}</small>
                </li>
              ))}
            </ul>
          )}
        </div>
      </dialog>
    </div>
  );
}
