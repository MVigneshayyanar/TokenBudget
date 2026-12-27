import { Facts } from '@/components/Facts';
import { QuietLink as Link } from '@/components/QuietLink';
import { ReadHead } from '@/components/ReadHead';
import { TokenCounter } from '@/components/TokenCounter';
import { about, MAKER, SITE, UPDATED } from '@/lib/site';

const TITLE = 'What is a token in AI?';
export const metadata = about('/what-is-a-token', `${TITLE} Meaning, examples and a counter`,
  'A token is a small piece of text, about one short word. Try the counter, and see how many tokens the same text needs in 16 languages, measured with Gemini.');

/** Real counts from Gemini 3.5 Flash-Lite, without the hidden start marker it adds to every text. */
const COUNTED: [text: string, tokens: number, why: string][] = [
  ['cat', 1, 'A short, common word'],
  ['Shakespeare', 1, 'Long, but very common'],
  ['photosynthesis', 2, 'A longer word, cut in two'],
  ['Thiruvananthapuram', 5, 'A rarer name, cut into many pieces'],
  ['do not', 2, 'One for each word'],
  ['don’t', 3, 'The apostrophe counts too'],
  ['one million', 2, 'One for each word'],
  ['1,000,000', 9, 'One for every digit and comma'],
  ['🙂', 1, 'Some emoji take several'],
];

/** Tokens in the full Universal Declaration of Human Rights, counted the same way. */
const LANGUAGES: [name: string, tokens: number][] = [
  ['English', 1920], ['Chinese', 1939], ['Bengali', 2262], ['Spanish', 2390], ['Arabic', 2465], ['Russian', 2611], ['French', 2635], ['Hindi', 2693],
  ['Marathi', 2848], ['Urdu', 2865], ['Malayalam', 3116], ['Tamil', 3390], ['Gujarati', 3488], ['Kannada', 3884], ['Telugu', 4574], ['Punjabi', 5487],
];
const ENGLISH = LANGUAGES[0]![1], MOST = LANGUAGES.at(-1)![1];

export default function WhatIsAToken() {
  return (
    <>
      <Facts data={{
        '@type': 'Article', headline: TITLE, url: `${SITE}/what-is-a-token`, image: `${SITE}/share.png`, inLanguage: 'en',
        datePublished: '2026-12-27', dateModified: UPDATED, author: MAKER, publisher: MAKER,
      }} />
      <ReadHead path="/what-is-a-token" title={TITLE}>
        A token is a small piece of text that an AI reads as one unit. A short, common word is usually one token.
        Long words and numbers are split into several, and each punctuation mark adds one more.
      </ReadHead>
      <article className="panel article">
        <h2>Count the tokens in your text</h2>
        <TokenCounter />
        <small>This is a close guess. In the game, Gemini gives the exact number.</small>

        <h2>How long is a token?</h2>
        <p>
          Google says a Gemini token is <a href="https://ai.google.dev/gemini-api/docs/tokens">about 4 characters, and 100 tokens are about 60 to 80 English words</a>.
          Each AI model splits text in its own way. This is what Gemini 3.5 Flash-Lite counts:
        </p>
        <table className="words">
          <thead><tr><th scope="col">Text</th><th scope="col" className="number">Tokens</th></tr></thead>
          <tbody>
            {COUNTED.map(([text, tokens, why]) => <tr key={text}><td><b>{text}</b> <span>{why}</span></td><td className="number">{tokens}</td></tr>)}
          </tbody>
        </table>

        <h2 id="languages">The same text in 16 languages</h2>
        <p>
          We counted the tokens in the Universal Declaration of Human Rights, the same document in every language.
          English needs the fewest. Tamil needs 77% more, and Punjabi almost three times as many.
        </p>
        <table className="bars">
          <thead><tr><th scope="col">Language</th><th scope="col">Tokens</th><th scope="col" className="number">vs English</th></tr></thead>
          <tbody>
            {LANGUAGES.map(([name, tokens]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td><span className="length" style={{ '--share': tokens / MOST } as React.CSSProperties}>{tokens.toLocaleString('en')}</span></td>
                <td className="number">{(tokens / ENGLISH).toFixed(1)}×</td>
              </tr>
            ))}
          </tbody>
        </table>
        <small>
          Measured on 27 December 2026 with Gemini 3.5 Flash-Lite. We compared the six official languages of the United Nations and ten major languages of India,
          using the texts from <a href="https://www.unicode.org/udhr/">UDHR in Unicode</a>. Translations differ in length, so small gaps mean little. Other AI models give other numbers.
        </small>
        <p>
          The gap comes from how tokens are made. An AI’s tokens are the pieces that appeared most often in the text it was built from.
          Common English words appeared often enough to be one token each. Words in other scripts are cut into pieces more often.
        </p>

        <h2>Why tokens matter</h2>
        <ul>
          <li><b>Price.</b> Most AI services charge developers for every token sent and received.</li>
          <li><b>Memory.</b> An AI can only take in so many tokens at once. This limit is called the context window.</li>
          <li><b>Speed.</b> An AI writes its reply one token after another, so longer replies take longer.</li>
        </ul>

        <h2>How to use fewer tokens at work</h2>
        <ul>
          <li>Say it once. Cut greetings, repeats and filler words.</li>
          <li>Ask for a short reply. Replies cost tokens too, and most services charge more for them.</li>
          <li>Paste only the part the AI needs, not the whole document.</li>
          <li>Keep the facts it needs. A short prompt that gets a wrong answer has to be asked again.</li>
        </ul>

        <h2>What is a token budget?</h2>
        <p>
          A token budget is the largest number of tokens you let an AI use for a job. Developers set one to control cost and length.
          Our game is named after it. You see an answer, and you try to make the AI say it with as few tokens as you can. Here is <Link href="/how-to-play">how to play</Link>.
        </p>
      </article>
    </>
  );
}
