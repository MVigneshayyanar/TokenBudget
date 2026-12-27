/** Letters per token, measured with Gemini on the same text in 26 languages. Other scripts come to about 4. */
const SIZES: [RegExp, number][] = [
  [/^[\x00-\x7f]+$/, 7],
  [/[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Hangul}\p{sc=Telugu}\p{sc=Kannada}\p{sc=Gujarati}\p{sc=Gurmukhi}]/u, 2],
  [/[\p{sc=Arabic}\p{sc=Thai}\p{sc=Malayalam}]/u, 3],
];

/**
 * Rough split of text into token-sized pieces, for live previews only.
 * Gemini's own count is what goes on the scoreboard.
 */
export function pieces(text: string): string[] {
  const out: string[] = [];
  for (const word of text.match(/[\p{L}\p{M}]+|\p{N}|([^\s\p{L}\p{M}\p{N}])\1*/gu) ?? []) {
    const size = SIZES.find(([script]) => script.test(word))?.[1] ?? 4;
    const chars = [...word];
    if (!/\p{L}/u.test(word) || chars.length <= size + Math.min(2, size - 2)) {
      out.push(word);
      continue;
    }
    for (let from = 0, to; from < chars.length; from = to) {
      to = from + size;
      while (/\p{M}/u.test(chars[to] ?? '')) to++; // A vowel sign stays with its letter.
      out.push(chars.slice(from, to).join(''));
    }
  }
  return out;
}
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const names = (list: string[]) => new Intl.ListFormat('en', { type: 'conjunction' }).format(list);

const ending = new Intl.PluralRules('en', { type: 'ordinal' });
export const ordinal = (n: number) => `${n}${{ zero: 'th', one: 'st', two: 'nd', few: 'rd', many: 'th', other: 'th' }[ending.select(n)]}`;
