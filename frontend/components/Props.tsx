'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { Avatar, PRESETS } from './Avatar';

const INK = '#16183a';
const letter = { fill: INK, stroke: 'none', fontWeight: 800, fontFamily: 'var(--display)', textAnchor: 'middle' } as const;

const DRAWINGS = {
  banana: <><path fill="#ffc93d" d="M27 12c-1 34 18 56 57 57 6 0 7 8 1 11C47 96 9 66 15 14Z" /><path fill="none" d="M24 38c8 20 24 33 48 37" /><path fill="#8a5a2b" d="M14 6h13v10H14Z" /></>,
  coin: <><circle cx="50" cy="50" r="40" fill="#ffc93d" /><circle cx="50" cy="50" r="29" fill="#ffe48f" /><text x="50" y="64" fontSize="38" {...letter}>T</text></>,
  trophy: <><path fill="none" d="M28 22H10q0 26 22 28M72 22h18q0 26-22 28" /><path fill="#ffc93d" d="M26 10h48v26q0 26-24 26T26 36Z" /><path fill="#ff8b73" d="M44 62h12v14h16v14H28V76h16Z" /></>,
  robot: <Avatar avatar={PRESETS[1]!} size={100} />,
  ghost: <Avatar avatar={PRESETS[2]!} size={100} />,
  burst: <Avatar avatar={PRESETS[5]!} size={100} />,
  pencil: <><path fill="#ffc93d" d="M66 10 88 32 36 84 14 62Z" /><path fill="#ff8fc4" d="m66 10 6-5q4-2 7 1l14 14q3 3 0 7l-5 5Z" /><path fill="#ffe9d0" d="M14 62 36 84 6 93Z" /><path fill={INK} d="m9 82 7 7-10 4Z" /></>,
  dice: <><rect x="12" y="12" width="76" height="76" rx="16" fill="#fff" />{[[32, 32], [68, 32], [50, 50], [32, 68], [68, 68]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="7" fill={INK} stroke="none" />)}</>,
  clock: <><path fill="none" strokeWidth="7" d="m24 80-8 11M76 80l8 11" /><circle cx="50" cy="50" r="38" fill="#ff8b73" /><circle cx="50" cy="50" r="28" fill="#fff" /><path fill="none" strokeWidth="6" d="M50 34v17l11 8" /></>,
  rocket: <><path fill="#ffc93d" d="M40 74h20L50 97Z" /><path fill="#ff8b73" d="M32 48 14 70l18 4ZM68 48l18 22-18 4Z" /><path fill="#fff" d="M50 4q20 18 20 44 0 16-6 28H36q-6-12-6-28Q30 22 50 4Z" /><circle cx="50" cy="40" r="10" fill="#58bdfb" /></>,
  heart: <path fill="#ff6b81" d="M50 88C10 60 6 40 12 26c8-17 30-15 38 3 8-18 30-20 38-3 6 14 2 34-38 62Z" />,
  bubble: <><path fill="#b5e4ff" d="M20 14h60q12 0 12 12v32q0 12-12 12H48L28 90V70h-8Q8 70 8 58V26q0-12 12-12Z" /><text x="50" y="58" fontSize="46" {...letter}>?</text></>,
  reply: <><path fill="#4ed69a" d="M20 14h60q12 0 12 12v32q0 12-12 12h-8v20L52 70H20Q8 70 8 58V26q0-12 12-12Z" /><path fill="none" strokeWidth="9" d="m32 43 13 12 23-26" /></>,
  bulb: <><path fill="#ffe48f" d="M50 8c36 0 40 38 18 54v10H32V62C10 46 14 8 50 8Z" /><path fill="#c3c8dc" d="M34 72h32v10q0 10-16 10T34 82Z" /><path fill="none" d="m40 44 10 8 10-8M50 52v20" /></>,
  star: <path fill="#ff8fc4" d="m50 8 13 27 30 4-22 21 6 30-27-15-27 15 6-30L7 39l30-4Z" />,
};
const NAMES = Object.keys(DRAWINGS) as (keyof typeof DRAWINGS)[];

interface Spot { sticker: number; x: number; y: number; size: number; away: number }
const between = (from: number, to: number) => from + Math.random() * (to - from);

/** Six different stickers in no set order: two on the left, two on the right, two at the bottom. Places are shares of the window. */
function shuffle(): Spot[] {
  const deck = NAMES.map((_, i) => i);
  const spot = (x: number, y: number): Spot => ({
    sticker: deck.splice(Math.floor(Math.random() * deck.length), 1)[0]!, x, y, size: between(68, 104), away: between(85, 150),
  });
  return [
    spot(.05, between(.12, .32)), spot(.05, between(.46, .7)),
    spot(.95, between(.12, .32)), spot(.95, between(.46, .7)),
    spot(between(.1, .36), .93), spot(between(.64, .9), .93),
  ];
}

/** Things on screen that stickers must not cover. What is inside a panel is covered by the panel. */
const SOLID = '.panel, .winner, .live, .demo-row, .tabs, .btn, .rooms-row, .rooms-none, .logo, .demo-tag, .writing, .toast';
const TEXT = 'h1, h2, p, li, .team-code, .rejoin, .links a';
/** Room kept clear around each sticker, which also covers its bobbing. */
const CLEAR = 22;

interface Box { x: number; y: number; r: number; b: number }
const meets = (a: Box, b: Box) => a.x < b.r && a.r > b.x && a.y < b.b && a.b > b.y;

function boxes(): Box[] {
  // A page to read is one column from top to bottom, so the stickers stay still beside it while it scrolls.
  const column = document.querySelector('.read')?.getBoundingClientRect();
  if (column) return [{ x: column.left, y: -1e5, r: column.right, b: 1e5 }];
  const found: Box[] = [];
  const range = document.createRange();
  for (const el of document.querySelectorAll('.shell :is(' + SOLID + ', ' + TEXT + ')')) {
    if (el.parentElement?.closest(SOLID) || el.closest('dialog, .sr-only')) continue;
    // A line of text is only as wide as its words, not its paragraph.
    range.selectNodeContents(el);
    const { left, top, right, bottom } = (el.matches(SOLID) ? el : range).getBoundingClientRect();
    if (right - left > 2 && bottom - top > 2) found.push({ x: left, y: top, r: right, b: bottom });
  }
  return found;
}

/** Gives each sticker the free spot nearest to its own place, or none if the screen is full. */
function arrange(spots: Spot[], taken: Box[], width: number, height: number) {
  const scale = Math.min(1, Math.max(.46, width / 1300));
  const gap = 60 * scale;
  const used: Box[] = [];
  return spots.map((spot) => {
    const homeY = spot.y * height, reach = spot.size * scale;
    let homeX = spot.x * width;
    // The side ones sit beside whatever is at their height, or else in line with the rest of the page,
    // and never near the middle.
    if (spot.y < .8 && taken.length) {
      const level = taken.filter((b) => b.y < homeY + reach / 2 && b.b > homeY - reach / 2);
      const margin = Math.min(...(level.length ? level : taken).map((b) => Math.min(b.x, width - b.r)));
      const x = Math.min(Math.max(margin - spot.away * scale, 0), width * .27);
      homeX = spot.x < .5 ? x : width - x;
    }
    for (const shrink of [1, .75]) {
      const size = spot.size * scale * shrink, half = size / 2 + CLEAR * scale;
      // Rather leave one out than put it far from its place, where they would bunch up.
      let best: { x: number; y: number } | null = null, least = (Math.min(width, height) * .35) ** 2;
      for (let y = half; y <= height - half; y += 14) for (let x = half; x <= width - half; x += 14) {
        const far = (x - homeX) ** 2 + (y - homeY) ** 2;
        if (far >= least) continue;
        const box = { x: x - half, y: y - half, r: x + half, b: y + half };
        const wide = { x: box.x - gap, y: box.y - gap, r: box.r + gap, b: box.b + gap };
        if (taken.some((b) => meets(box, b)) || used.some((b) => meets(wide, b))) continue;
        best = { x, y }; least = far;
      }
      if (best) {
        used.push({ x: best.x - half, y: best.y - half, r: best.x + half, b: best.y + half });
        return { x: best.x - size / 2, y: best.y - size / 2, size };
      }
    }
    return null;
  });
}

/** Six stickers in the empty space, a new mix on every page. They slide out of the way when something appears there. */
export function Props() {
  const layer = useRef<HTMLDivElement>(null);
  const page = usePathname();
  useEffect(() => {
    const stickers = [...layer.current!.children] as HTMLElement[];
    const spots = shuffle();
    let last = '', timer: ReturnType<typeof setTimeout> | undefined;
    const place = () => {
      timer = undefined;
      const taken = boxes();
      const now = [innerWidth, innerHeight, ...taken.flatMap((b) => [b.x, b.y, b.r, b.b].map((n) => Math.round(n / 4)))].join();
      if (now === last) return;
      last = now;
      const placed = new Map(arrange(spots, taken, innerWidth, innerHeight).map((place, i) => [spots[i]!.sticker, place]));
      stickers.forEach(({ style }, i) => {
        const place = placed.get(i);
        style.opacity = place ? '1' : '0';
        if (place) style.transform = `translate(${place.x}px, ${place.y}px) scale(${place.size / 100})`;
      });
    };
    const soon = () => { timer ??= setTimeout(place, 60); };
    const changes = new MutationObserver(soon);
    changes.observe(document.body, { childList: true, characterData: true, subtree: true });
    addEventListener('resize', soon);
    void document.fonts.ready.then(soon);
    // Boxes can also move with no change to the page itself, as when an entrance animation ends.
    const check = setInterval(soon, 1000);
    place();
    return () => { changes.disconnect(); removeEventListener('resize', soon); clearTimeout(timer); clearInterval(check); };
  }, [page]);
  return (
    <div className="props" aria-hidden="true" ref={layer}>
      {NAMES.map((name, i) => (
        <span key={name}>
          <svg viewBox="0 0 100 100" stroke={INK} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round"
            style={{ animationDuration: `${7 + (i * 3) % 5}s`, animationDelay: `${-i * 1.7}s` }}>{DRAWINGS[name]}</svg>
        </span>
      ))}
    </div>
  );
}


