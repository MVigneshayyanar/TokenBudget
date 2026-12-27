'use client';

import { useState } from 'react';
import { pieces, plural } from '@/lib/tokens';

/** Splits text into tokens while you type. The box keeps its size whatever is in it. */
export function TokenCounter() {
  const [text, setText] = useState('What is the yellow fruit monkeys eat?');
  const parts = pieces(text);
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return (
    <div className="counter">
      <div>
        <label htmlFor="counter">Type in any language</label>
        <textarea id="counter" value={text} onChange={(e) => setText(e.target.value)} maxLength={600} spellCheck={false} />
      </div>
      <div aria-hidden="true" data-nosnippet="">
        <span>Split into tokens</span>
        <div className="counter-chips">
          {parts.map((part, i) => <span key={i} className={`chip t${(i % 5) + 1}`}>{part}</span>)}
        </div>
      </div>
      <output htmlFor="counter"><b>About {plural(parts.length, 'token')}</b> for {plural(words, 'word')}</output>
    </div>
  );
}
