import { HomeActions } from '@/components/HomeActions';
import { Rules } from '@/components/Lobby';
import { Logo } from '@/components/Logo';

const WORDY = ['Can', 'you', 'find', 'the', 'name', 'of', 'the', 'CM', 'of', 'Tamil', 'Nadu', '?'];
const SHORT = ['tn', 'cm', 'name'];

export default function Home() {
  return (
    <div className="shell home">
      <header><Logo link={false} /></header>
      <main>
        <h1>You get the answer. Ask the shortest question.</h1>
        <p className="lede">Make the AI reply with the answer on your screen, using fewer tokens than everyone else.</p>
        <div className="demo" role="img" aria-label="Example: a 12 token question cut down to three tokens, tn cm name.">
          <p className="demo-line long" aria-hidden="true">
            {WORDY.map((w, i) => <span key={i} className={`chip t${(i % 5) + 1}`} style={{ animationDelay: `${600 + i * 70}ms` }}>{w}</span>)}
            <b>about 12 tokens</b>
          </p>
          <p className="demo-line short" aria-hidden="true">
            {SHORT.map((w, i) => <span key={i} className={`chip t${i + 1}`}>{w}</span>)}
            <b>3 tokens</b>
          </p>
        </div>
        <HomeActions />
      </main>
      <footer><h2>How to win</h2><Rules /></footer>
    </div>
  );
}
