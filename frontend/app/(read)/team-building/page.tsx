import { QuietLink as Link } from '@/components/QuietLink';
import { ReadHead } from '@/components/ReadHead';
import { about } from '@/lib/site';

export const metadata = about('/team-building', 'Free AI icebreaker game for remote teams',
  'A 20-minute online team building game for video calls. One person shares the screen, everyone plays in the browser. No app, no sign-up. Host plan included.');

export default function TeamBuilding() {
  return (
    <>
      <ReadHead path="/team-building" title="A free AI icebreaker for remote teams">
        Token Budget is an online team building game that takes 20 minutes. Everyone plays at once during a video call, with nothing to install.
        The answer is always on the screen, so no one is left out for not knowing it.
      </ReadHead>
      <article className="panel article">
        <h2>Why it works for teams</h2>
        <ul>
          <li><b>Nobody waits for a turn.</b> Everyone writes questions at the same time.</li>
          <li><b>It isn’t a quiz.</b> Everyone can see the answer, so a new colleague has the same chance as the person who knows everything.</li>
          <li><b>Wrong replies are fun.</b> Everyone sees what the AI told the others, such as Tarzan when the answer was Lion.</li>
          <li><b>It’s useful.</b> People learn how an AI reads a question, and <Link href="/what-is-a-token">what a token is</Link>.</li>
        </ul>

        <h2>A 20-minute plan for the host</h2>
        <table>
          <thead><tr><th scope="col">Minutes</th><th scope="col">What to do</th></tr></thead>
          <tbody>
            <tr><td className="time">0 to 3</td><td>Create a team and share your screen. Choose “I present”, so you run the game while the others play. Paste the link into the call’s chat.</td></tr>
            <tr><td className="time">3 to 5</td><td>Show one example. “What is the yellow fruit monkeys eat?” costs 8 tokens and “monkey fruit” costs 2. Both get Banana.</td></tr>
            <tr><td className="time">5 to 16</td><td>Play 5 rounds of 2 minutes. Everyone watches the points change on your screen.</td></tr>
            <tr><td className="time">16 to 20</td><td>Look at the podium, then ask the winner how they found their shortest question. You can save the final table as a PDF.</td></tr>
          </tbody>
        </table>

        <h2>Topics that work well</h2>
        <p>
          A topic can be anything up to 40 characters. For a mixed group, pick something everyone shares, such as Food, Movies, Space or World cities.
          For a team that works together, try your own field, such as Marketing or Software.
        </p>

        <h2>Common questions</h2>
        <h3>How many people can join?</h3>
        <p>There is no fixed limit. With more than about 12, let people play in pairs. They have to agree on a question, which gets them talking.</p>
        <h3>Can we play in one room?</h3>
        <p>Yes. Put the presenter’s screen on a TV and let people use their phones.</p>
        <h3>Does the host play too?</h3>
        <p>You choose. Present the game and only watch the points, or play with everyone else.</p>
        <h3>Is it safe for work?</h3>
        <p>
          Questions go to Google’s Gemini to get a reply, so nobody should type client names or company secrets.
          Teams and their questions are deleted after about 7 days. Read more on the <Link href="/privacy">privacy page</Link>.
        </p>
        <h3>What does it cost?</h3>
        <p>Nothing. There are no accounts and no trial. New players can read <Link href="/how-to-play">the full rules</Link> first.</p>
      </article>
    </>
  );
}
