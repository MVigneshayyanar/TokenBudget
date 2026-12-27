import { QuietLink as Link } from '@/components/QuietLink';
import { ReadHead } from '@/components/ReadHead';
import { about } from '@/lib/site';

export const metadata = about('/ai-workshop', 'AI workshop activity: teach tokens and prompting',
  'A free 30-minute activity for company training and adult classes. Groups compete to get the right answer from an AI with the fewest tokens. Plan included.');

export default function AiWorkshop() {
  return (
    <>
      <ReadHead path="/ai-workshop" title="A 30-minute activity for AI workshops">
        Groups compete to get the right answer from an AI with the fewest tokens. They see for themselves what a token is
        and how few words a clear question needs. It’s free and runs in the browser.
      </ReadHead>
      <article className="panel article">
        <h2>What people learn</h2>
        <ul>
          <li><b>A token isn’t a word.</b> Numbers, capital letters and some languages cost more than you’d expect.</li>
          <li><b>A clear question can be short.</b> “liquid metal” gets Mercury for 2 tokens. “Which metal is liquid at room temperature?” gets the same for 8.</li>
          <li><b>A vague question fails.</b> “jungle king” gets Tarzan, not Lion. “king animal” gets Lion.</li>
        </ul>

        <h2>The plan</h2>
        <table>
          <thead><tr><th scope="col">Minutes</th><th scope="col">What to do</th></tr></thead>
          <tbody>
            <tr><td className="time">0 to 5</td><td>Open the <Link href="/what-is-a-token">token counter</Link> on the big screen. Type a sentence from the group. Then ask them to make it cheaper without losing its meaning.</td></tr>
            <tr><td className="time">5 to 10</td><td>Create a team and choose “I present”. Form groups of 2 to 4 with one device each, and let them join with the code.</td></tr>
            <tr><td className="time">10 to 22</td><td>Play 5 rounds of 2 minutes. Use a topic from your course.</td></tr>
            <tr><td className="time">22 to 30</td><td>Talk it through with the questions below.</td></tr>
          </tbody>
        </table>

        <h2>Questions for the discussion</h2>
        <ol>
          <li>Which words did the winning question leave out? Why did the AI still understand it?</li>
          <li>When did a short question get the wrong answer? Which word fixed it?</li>
          <li>Why does the same sentence cost more in Tamil than in English?</li>
          <li>When is a longer prompt worth its tokens?</li>
        </ol>

        <h2>What the game doesn’t teach</h2>
        <p>
          In real work the shortest prompt is rarely the best one. The game trains people to drop words that add nothing.
          To show the other side, give everyone a real task afterwards, such as an email to a customer. Compare a 5-word prompt with one that
          includes the facts, the tone and the length you want.
        </p>

        <h2>Before you start</h2>
        <ul>
          <li>It’s for people aged 18 or over, such as company teams, college classes and meetups. That age comes from <a href="https://ai.google.dev/gemini-api/terms">Google’s terms</a> for apps that use Gemini.</li>
          <li>Questions go to Google’s Gemini, so ask people not to type personal details. See the <Link href="/privacy">privacy page</Link>.</li>
          <li>Play one <Link href="/solo">solo game</Link> first, so you know how it feels. It takes up to 10 minutes.</li>
        </ul>
      </article>
    </>
  );
}
