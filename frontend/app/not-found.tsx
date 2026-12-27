import type { Metadata } from 'next';
import { Logo } from '@/components/Logo';
import { QuietLink as Link } from '@/components/QuietLink';

export const metadata: Metadata = { title: 'Page not found' };
export default function NotFound() {
  return (
    <div className="shell">
      <header className="bar solo"><Logo /></header>
      <main>
        <div className="center">
          <h1>This page doesn’t exist</h1>
          <p className="lede">The link may be old or mistyped.</p>
          <Link className="btn primary" href="/">Go to the home page</Link>
        </div>
      </main>
    </div>
  );
}
