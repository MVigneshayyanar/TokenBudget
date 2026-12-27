import { ReadHead } from '@/components/ReadHead';
import { about, MAKER } from '@/lib/site';

export const metadata = about('/privacy', 'Privacy | Token Budget',
  'What Token Budget keeps, for how long, and who sees it. No account, no email address, no ads and no tracking cookies.');

export default function Privacy() {
  return (
    <>
      <ReadHead path="/privacy" title="Privacy">
        You play without an account, under any name you like. We don’t ask for an email address or phone number, and we use no ads or tracking cookies.
      </ReadHead>
      <article className="panel article">
        <h2>What we keep</h2>
        <ul>
          <li>The name and character you pick, your team’s name and topic, your questions, the AI’s replies and your points.</li>
          <li>We delete a team with all of this about 7 days after it was created.</li>
          <li>To stop misuse, we count requests from each internet address for up to 10 minutes. We store a scrambled form of the address.</li>
          <li>We count page visits with Vercel Web Analytics, which uses no cookies. It records the page, the site you came from, your country or region, and your type of browser and device. We remove team codes from the page address first.</li>
        </ul>

        <h2>Who else sees it</h2>
        <ul>
          <li>
            <b>Google.</b> Every question and topic goes to Google’s Gemini to get a reply. Google may use this text to improve its products,
            and people there may read it. Your name is not sent, so never type personal or private details in a question. See <a href="https://ai.google.dev/gemini-api/terms">Google’s terms</a>.
          </li>
          <li><b>Your team.</b> They see your name, character and points, and the AI’s replies to you. When a round ends, they also see the shortest winning question and who wrote it.</li>
          <li><b>Everyone, if the team is public.</b> Its name and topic, and its owner’s name and character, are listed on the home page.</li>
          <li><b>Our hosts.</b> The game runs on Vercel and stores its data with Neon. They keep short technical logs, as most hosts do.</li>
        </ul>

        <h2>What stays on your device</h2>
        <p>Your browser remembers your name and character, the teams you joined and today’s solo game. It also keeps a random code that limits solo play to once a day. Clearing this site’s data in your browser removes it all.</p>

        <h2>Age</h2>
        <p>The game is for people aged 18 or over.</p>

        <h2>Contact</h2>
        <p>Token Budget is made by {MAKER.name}. You can reach us on the <a href="https://www.reversun.com/contact">contact page</a>.</p>
      </article>
    </>
  );
}
