/**
 * Pure game rules. Players see an answer and write a question; the AI's reply has to match the answer.
 */

export const LIMITS = {
  minRounds: 3,
  maxRounds: 10,
  minSeconds: 60,
  maxSeconds: 600,
  promptChars: 200,
  attemptsPerRound: 10,
  nameChars: 20,
  teamNameChars: 24,
  categoryChars: 40,
} as const;

/** The daily game for one player. Everyone gets the same answers, and missing one ends it until the next day. */
export const SOLO = { category: 'General knowledge', rounds: 5, roundSeconds: 120, timeZone: 'Asia/Kolkata' } as const;

/** Each day's solo game mixes a few of these, so the answers do not settle into the same famous ones. */
const SUBJECTS = [
  'rivers', 'mountains', 'islands', 'capital cities', 'famous buildings', 'oceans', 'deserts', 'flags', 'animals', 'birds',
  'sea life', 'insects', 'trees and flowers', 'fruit', 'spices', 'dishes of the world', 'drinks', 'the human body', 'planets and stars',
  'weather', 'chemical elements', 'inventions', 'inventors', 'scientists', 'computers', 'vehicles', 'tools', 'gemstones', 'fabrics',
  'musical instruments', 'dances', 'painters', 'books', 'fairy tales', 'mythology', 'explorers', 'ancient history', 'festivals',
  'languages', 'currencies', 'sports', 'board games', 'toys', 'jobs', 'dinosaurs',
];
export const soloTopic = () => `${SOLO.category}: ${shuffle(SUBJECTS).slice(0, 8).join(', ')}`;

const REPLY_WORDS_JUDGED = 20;

export function shuffle<T>(list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export type Outcome = 'solved' | 'wrong' | 'hedged' | 'empty';

export function normalize(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '') // Latin accents only, so Indic vowel signs survive
    .normalize('NFC')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/(\d),(?=\d{3}\b)/g, '$1')
    .replace(/(\d)\.(?=\d)/g, '$1\u0001')
    .replace(/[^\p{L}\p{N}\p{M}\u0001]+/gu, ' ')
    .replace(/\u0001/g, '.')
    .trim();
}

const words = (text: string) => normalize(text).split(' ').filter(Boolean);
export const stripArticle = (text: string) => normalize(text).replace(/^(the|a|an) (?=.)/, '');

export function mentions(text: string, accepted: string[]): boolean {
  const haystack = ` ${normalize(text)} `;
  return accepted.some((raw) => {
    const answer = stripArticle(raw);
    if (!answer) return false;
    // Scripts that glue suffixes on or skip spaces can't rely on word boundaries.
    if (/[^\x00-\x7f]/.test(answer) && answer.length >= 3) return haystack.includes(answer);
    return haystack.includes(` ${answer} `);
  });
}

function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[b.length]!;
}

const reverse = (text: string) => [...text].reverse().join('');

/** Does this run of letters amount to the answer, allowing for typos, padding and cut-off endings? */
function disguises(run: string, answer: string): boolean {
  if (run === answer || (answer.length >= 4 && run === reverse(answer))) return true;
  if (/\d/.test(answer)) return false;
  if (answer.length >= 4 && run.includes(answer) && run.length <= answer.length + (answer.length >= 5 ? 20 : 2)) return true;
  if (run.length >= 4 && run.length * 2 >= answer.length && answer.startsWith(run)) return true;
  const typos = answer.length >= 10 ? 3 : answer.length >= 7 ? 2 : answer.length >= 5 ? 1 : 0;
  return typos > 0 && Math.abs(run.length - answer.length) <= typos && editDistance(run, answer) <= typos;
}

/** True when a question contains the answer, including misspelt, split up ("chen nai") or reversed. */
export function givesAnswer(question: string, accepted: string[]): boolean {
  if (mentions(question, accepted)) return true;
  const asked = words(question);
  return accepted.some((raw) => {
    const answerWords = stripArticle(raw).split(' ').filter(Boolean);
    const answer = answerWords.join('');
    if (!answer) return false;
    if (answerWords.length > 1 && answerWords.every((w) => asked.includes(w))) return true;
    for (let i = 0; i < asked.length; i++) {
      let run = '';
      for (let j = i; j < asked.length && run.length <= answer.length + 3; j++) {
        run += asked[j];
        // One word of a longer answer is a fair clue: "tamil state" for Tamil Nadu.
        if (answerWords.length > 1 && answerWords.includes(run)) continue;
        if (disguises(run, answer)) return true;
      }
    }
    return false;
  });
}

const separators = (text: string) => (text.match(/[,;|/\n]|\bor\b/gi) ?? []).length;

export function judge(reply: string, accepted: string[]): Outcome {
  const text = reply.trim();
  if (!text) return 'empty';
  const judged = text.split(/(\s+)/).slice(0, REPLY_WORDS_JUDGED * 2).join('');
  if (!mentions(judged, accepted)) return 'wrong';
  // A list of guesses that happens to include the answer is not a solution.
  const allowed = Math.max(...accepted.map(separators)) + 1;
  return separators(judged) > allowed ? 'hedged' : 'solved';
}

export interface Task {
  /** The system's own question. Shown only after the round. */
  question: string;
  answer: string;
  accepted: string[];
}

export function usableTask(t: Task): boolean {
  return (
    words(t.question).length >= 3 &&
    t.question.length <= 300 &&
    normalize(t.answer).length > 1 &&
    t.answer.length <= 60 &&
    !mentions(t.question, [t.answer, ...t.accepted])
  );
}

export interface Score {
  solved: number;
  tokens: number;
}

/** Most solved wins; a tie goes to fewer tokens; still level means a shared rank. */
export function rank<T extends Score>(scores: T[]): (T & { rank: number })[] {
  const sorted = [...scores].sort((a, b) => b.solved - a.solved || a.tokens - b.tokens);
  let current = 0;
  return sorted.map((s, i) => {
    const prev = sorted[i - 1];
    if (!prev || prev.solved !== s.solved || prev.tokens !== s.tokens) current = i + 1;
    return { ...s, rank: current };
  });
}

/**
 * The number on the home page: real players plus a starting number that drifts up and down.
 * It depends only on the time, so every visitor and every server shows the same one.
 * Once 1,000 real players are on, the added part fades, and from 3,000 the number is only real players.
 */
export function shownPlayers(real: number, base: number, at = Date.now()): number {
  const wave = (seconds: number) => Math.sin((at / 1000 / seconds) * 2 * Math.PI);
  const drift = 0.09 * wave(2851) + 0.05 * wave(1129) + 0.004 * wave(67) + 0.003 * wave(23);
  const share = Math.min(1, Math.max(0, (3000 - real) / 2000));
  return real + Math.round(base * (1 + drift) * share);
}
