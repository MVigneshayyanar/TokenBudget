'use client';

import { useRef } from 'react';
import { plural } from '@/lib/tokens';
import type { Attempt } from '@/lib/types';
import { Chips } from './Chips';

const VERDICT: Record<Attempt['outcome'], string> = {
  solved: 'It’s a match',
  wrong: 'No match',
  hedged: 'No match, too many answers',
  empty: 'No reply',
};

/** One reply. The short form leaves the question out, since it is still in the box above. */
function Item({ attempt: a, short }: { attempt: Attempt; short?: boolean }) {
  return (
    <li className={a.solved ? 'good' : ''}>
      {!short && <Chips text={a.prompt} />}
      <p><span>AI: </span>{a.reply || '(no reply)'}</p>
      <b>{plural(a.tokens, 'token')}</b>
      <small className="verdict">{VERDICT[a.outcome]}</small>
    </li>
  );
}

/** Shows the newest reply, or why the last question was refused, in a slot that is always there. The full list opens on top, so the game never has to make room for it. */
export function History({ attempts, error }: { attempts: Attempt[]; error: string | null }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const latest = attempts.at(-1);
  const close = () => dialog.current?.close();
  return (
    <div className="last">
      <div className="reply" aria-live="polite">
        {error ? <p className="reply-note error">{error}</p>
          : latest ? <ul className="attempts" aria-label="Your last question"><Item key={latest.id} attempt={latest} short /></ul>
          : <p className="reply-note">The AI’s reply shows here.</p>}
      </div>
      <button type="button" className="btn quiet" disabled={!latest} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>History ({attempts.length})</button>
      {/* A press on the dialog itself, not its content, is a press on the backdrop. */}
      <dialog ref={dialog} className="history" aria-labelledby="history-title" onClick={(e) => e.target === e.currentTarget && close()}>
        <div className="panel">
          <header className="panel-head">
            <h2 id="history-title">Your questions</h2>
            <button type="button" className="btn quiet" onClick={close}>Close</button>
          </header>
          <ol className="attempts" tabIndex={0} aria-label="Your questions, newest first">
            {[...attempts].reverse().map((a) => <Item key={a.id} attempt={a} />)}
          </ol>
          <p className="history-total"><span>{plural(attempts.length, 'question')}</span><b>{plural(attempts.reduce((sum, a) => sum + a.tokens, 0), 'token')}</b></p>
        </div>
      </dialog>
    </div>
  );
}
