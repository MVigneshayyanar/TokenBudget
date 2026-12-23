/**
 * Rough split of text into token-sized pieces, for the live preview only.
 * Gemini's own count is what goes on the scoreboard.
 */
export function pieces(text: string): string[] {
  const out: string[] = [];
  for (const word of text.match(/[\p{L}\p{M}]+|\p{N}|[^\s\p{L}\p{M}\p{N}]/gu) ?? []) {
    const size = /^[\x00-\x7f]+$/.test(word) ? 7 : 4;
    const chars = [...word];
    if (chars.length <= size + 2) out.push(word);
    else for (let i = 0; i < chars.length; i += size) out.push(chars.slice(i, i + size).join(''));
  }
  return out;
}
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const names = (list: string[]) => new Intl.ListFormat('en', { type: 'conjunction' }).format(list);

const ending = new Intl.PluralRules('en', { type: 'ordinal' });
export const ordinal = (n: number) => `${n}${{ zero: 'th', one: 'st', two: 'nd', few: 'rd', many: 'th', other: 'th' }[ending.select(n)]}`;
