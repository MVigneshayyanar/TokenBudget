import { QuietLink as Link } from '@/components/QuietLink';
import { ReadHead } from '@/components/ReadHead';
import { about } from '@/lib/site';

export const metadata = about('/how-to-play', 'How to play Token Budget: rules, scoring and tips',
  'Make the AI say the answer with the fewest tokens. How to start a game, how scoring works, and six tips tested on the game’s own AI.');

export default function HowToPlay() {
  return (
    <>
      <ReadHead path="/how-to-play" title="How to play Token Budget">
        Everyone sees the same answer, such as Banana. You write a question that makes the AI say it.
        Solve the most answers to win. In a tie, the fewest tokens wins.
      </ReadHead>
      <article className="panel article">
        <h2>Start a game</h2>
        <ol>
          <li><b>Create a team.</b> Give it a name, and make it private or public. You get a link and a code to share.</li>
          <li><b>Share the link.</b> Friends open it and pick a name. There is no app and no account.</li>
          <li><b>Choose the game.</b> Pick any topic, 3 to 10 rounds, and 1 to 10 minutes a round.</li>
          <li><b>Press “Start game”.</b> The first answer appears for everyone at the same moment.</li>
        </ol>

        <h2>What a round looks like</h2>
        <p>Say the answer is <b>Mercury</b>. Two players get the AI to say it:</p>
        <table>
          <thead><tr><th scope="col">Question</th><th scope="col">AI says</th><th scope="col" className="number">Tokens</th></tr></thead>
          <tbody>
            <tr><td>Which metal is liquid at room temperature?</td><td>Mercury</td><td className="number">8</td></tr>
            <tr><td>liquid metal</td><td>Mercury</td><td className="number">2</td></tr>
          </tbody>
        </table>
        <p>Both solved it, but the second question cost 6 fewer tokens. After each round everyone sees the shortest winning question, and the next round starts 5 seconds later.</p>

        <h2>The rules</h2>
        <ul>
          <li>Never use the answer in your question. Misspelling it, splitting it up or writing it backwards is blocked too. A blocked question costs nothing.</li>
          <li>The AI has to give one answer. A reply that lists several doesn’t count.</li>
          <li>You can ask up to 10 questions a round, each up to 200 characters long.</li>
          <li>You can see what the AI answered other players, but not what they asked.</li>
        </ul>

        <h2>How scoring works</h2>
        <ul>
          <li>The player who solves the most answers wins.</li>
          <li>If that is a tie, fewer tokens wins. If the tokens are equal too, players share the place.</li>
          <li>Every question costs its tokens, right or wrong. If the AI can’t reply, you pay nothing.</li>
          <li>Google’s Gemini counts the tokens, and only in the words you wrote.</li>
        </ul>

        <h2>Six tips for spending fewer tokens</h2>
        <p>We tested each one on the game’s own AI.</p>
        <ol>
          <li><b>Drop the small words.</b> “What is the yellow fruit monkeys eat?” costs 8 tokens. “monkey fruit” costs 2, and the AI still says Banana.</li>
          <li><b>Skip the question mark.</b> It costs a whole token, and the AI doesn’t need it.</li>
          <li><b>Write big round numbers in words.</b> “one million” costs 2 tokens. “1,000,000” costs 9, one for every digit and comma.</li>
          <li><b>Don’t type in capitals.</b> “banana” costs 1 token and “BANANA” costs 2.</li>
          <li><b>Swap a word for a more common one.</b> “tallest mountain” costs 3 tokens and “highest mountain” costs 2. Both get Mount Everest.</li>
          <li><b>Think about what else it could mean.</b> “jungle king” gets Tarzan, not Lion. “king animal” gets Lion.</li>
        </ol>

        <h2>Four ways to play</h2>
        <ul>
          <li><b>Private team.</b> Only people with your code can join.</li>
          <li><b>Public team.</b> It is listed on the home page, and anyone can join.</li>
          <li><b>Presenter.</b> The owner shows the points on a big screen while the others play. It suits <Link href="/team-building">work teams</Link> and <Link href="/ai-workshop">workshops</Link>.</li>
          <li><b>Solo.</b> Five general knowledge answers a day, the same for everyone, with 2 minutes each. Miss one and it’s over until the next day, which starts at midnight in India.</li>
        </ul>

        <h2>Common questions</h2>
        <h3>Is Token Budget free?</h3>
        <p>Yes. There is nothing to buy and no account to make.</p>
        <h3>How many people can play?</h3>
        <p>Two or more, with no fixed limit. The screens are made for up to about 12. In a bigger group, play in pairs.</p>
        <h3>Which AI does the game use?</h3>
        <p>Google’s Gemini. Everyone in a game gets the same model with the same instructions.</p>
        <h3>Can we play in our own language?</h3>
        <p>Yes. Write the topic in your language, and the answers come in it too. Some languages cost more tokens than others. See <Link href="/what-is-a-token#languages">how 16 languages compare</Link>.</p>
        <h3>Is this prompt golf?</h3>
        <p>It’s a group version of it. In prompt golf you try to get a result from an AI with the shortest prompt. Token Budget adds other players, a clock, and a score in tokens instead of letters.</p>
        <h3>Can every answer be solved?</h3>
        <p>Yes. Before a game starts, the AI has to answer its own question for every round. You see that question when the round ends.</p>
        <h3>Is there an age limit?</h3>
        <p>Yes, 18. It comes from <a href="https://ai.google.dev/gemini-api/terms">Google’s terms</a> for apps that use Gemini.</p>
      </article>
    </>
  );
}
