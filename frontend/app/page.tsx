import { Facts } from '@/components/Facts';
import { HomeActions } from '@/components/HomeActions';
import { LiveCount, LiveProvider, PublicRooms } from '@/components/Live';
import { Rules } from '@/components/Lobby';
import { Logo } from '@/components/Logo';
import { QuietLink as Link } from '@/components/QuietLink';
import { about, MAKER, NAME, PAGES, SITE, SUMMARY } from '@/lib/site';

export const metadata = about('/', 'Token Budget: free AI party game for friends and teams', SUMMARY);

/** Who we are, for search engines. The name shown above our links in search results comes from the first part. */
const SELF = {
  '@graph': [
    { '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: NAME, alternateName: ['Token Budget Game', 'tokenbudget.reversun.com'], inLanguage: 'en', publisher: { '@id': MAKER['@id'] } },
    {
      '@type': 'VideoGame', '@id': `${SITE}/#game`, url: `${SITE}/`, name: NAME, description: SUMMARY, image: `${SITE}/share.png`,
      genre: ['Party game', 'Word game'], applicationCategory: 'GameApplication', operatingSystem: 'Any', gamePlatform: 'Web browser',
      playMode: ['https://schema.org/MultiPlayer', 'https://schema.org/SinglePlayer'], typicalAgeRange: '18-', inLanguage: 'en',
      isAccessibleForFree: true, offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' }, publisher: { '@id': MAKER['@id'] },
    },
    MAKER,
  ],
};

const WORDY = ['What', 'is', 'the', 'yellow', 'fruit', 'monkeys', 'eat', '?'];
const SHORT = ['monkey', 'fruit'];

/** One question, what the AI said to it, and what it cost. */
function Example({ words, wins = false }: { words: string[]; wins?: boolean }) {
  return (
    <div className={`demo-row ${wins ? 'wins' : ''}`} aria-hidden="true">
      <p className="demo-ask">
        {words.map((w, i) => <span key={i} className={`chip ${wins ? `t${i + 1}` : ''}`}>{w}</span>)}
        {wins && <strong>Wins</strong>}
      </p>
      <p className="demo-says"><b>Banana</b></p>
      <p className="demo-cost">{words.length} tokens</p>
    </div>
  );
}

export default function Home() {
  return (
    <div className="shell">
      <Facts data={SELF} />
      <header className="bar links">
        <Link href={PAGES[0]!.path}>{PAGES[0]!.label}</Link>
        <Logo link={false} />
        <Link href={PAGES[1]!.path}>{PAGES[1]!.label}</Link>
      </header>
      <main>
        <LiveProvider>
        <div className="home">
          <section className="hero">
            <LiveCount />
            <h1><span>We give the answer.</span> <span>You ask the shortest question.</span></h1>
            <div className="demo" role="img" aria-label={`Example. Make the AI say Banana. A long question gets Banana for ${WORDY.length} tokens. The short question, monkey fruit, gets Banana for ${SHORT.length} tokens and wins.`}>
              <p className="demo-answer" aria-hidden="true">Make the AI say <b>Banana</b></p>
              <Example words={WORDY} />
              <Example words={SHORT} wins />
            </div>
            <p className="demo-note"><span>Free AI party game. Fewest tokens wins.</span> <span>A token is about one word.</span></p>
          </section>
          <HomeActions />
          <PublicRooms />
          <Rules />
        </div>
        </LiveProvider>
      </main>
    </div>
  );
}
