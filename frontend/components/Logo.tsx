import { QuietLink as Link } from './QuietLink';

export function Logo({ link = true }: { link?: boolean }) {
  const mark = (
    <>
      <span className="chip t3">Token</span>
      <span className="chip t5">Budget</span>
    </>
  );
  return link ? <Link href="/" className="logo" aria-label="Token Budget home">{mark}</Link> : <span className="logo">{mark}</span>;
}
