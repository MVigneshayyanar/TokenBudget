import { HomeActions } from '@/components/HomeActions';
import { Rules } from '@/components/Lobby';
import { Logo } from '@/components/Logo';

const WORDY = ['Can', 'you', 'find', 'the', 'name', 'of', 'the', 'CM', 'of', 'Tamil', 'Nadu', '?'];
const SHORT = ['tn', 'cm', 'name'];

export default function Home() {
  return (
    <div className="shell">
      <header className="bar solo"><Logo link={false} /></header>
      <main>
        <div className="home">
          <section className="hero">
            <h1>You get the answer. Ask the shortest question.</h1>
            <p className="lede">Make the AI say it with fewer tokens than everyone else.</p>
          </section>
          <div className="demo" role="img" aria-label="Example: a 12 token question cut down to about three tokens, tn cm name.">
            <p className="demo-long" aria-hidden="true">
              {WORDY.map((w, i) => <span key={i} className="chip t3" style={{ animationDelay: `${600 + i * 70}ms` }}>{w}</span>)}
            </p>
            <p className="demo-short" aria-hidden="true">
              {SHORT.map((w, i) => <span key={i} className={`chip t${i + 1}`}>{w}</span>)}
            </p>
          </div>
          <HomeActions />
          <Rules />
        </div>
      </main>
    </div>
  );
}
