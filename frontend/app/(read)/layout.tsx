import { Logo } from '@/components/Logo';
import { QuietLink as Link } from '@/components/QuietLink';
import { MAKER, PAGES } from '@/lib/site';
import './read.css';

/** Pages to read rather than play. Unlike the game's screens, these scroll. */
export default function ReadLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell read">
      <header className="bar">
        <Logo />
        <Link href="/" className="btn primary">Play now</Link>
      </header>
      <main>{children}</main>
      <section className="panel ready">
        <h2>Ready to play?</h2>
        <p className="hint">It’s free, and there is nothing to install.</p>
        <div className="pair">
          <Link href="/solo" className="btn">Play solo</Link>
          <Link href="/create" className="btn primary">Create a team</Link>
        </div>
      </section>
      <footer>
        <nav aria-label="More about the game">
          {PAGES.map((page) => <Link key={page.path} href={page.path}>{page.label}</Link>)}
        </nav>
        <p>Made by <a href={MAKER.url}>{MAKER.name}</a></p>
      </footer>
    </div>
  );
}
