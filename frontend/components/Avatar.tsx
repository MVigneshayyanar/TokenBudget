import type { AvatarConfig } from '@/lib/types';

const INK = '#16183a';
export const COLORS = ['#8f7dff', '#4ed69a', '#ffc93d', '#ff8b73', '#58bdfb', '#ff8fc4', '#a9dc4b', '#c3c8dc'];

const shapes = [
  <circle key="0" cx="50" cy="58" r="34" />,
  <rect key="1" x="17" y="25" width="66" height="66" rx="16" />,
  <path key="2" d="M50 22 81 40v36L50 94 19 76V40Z" />,
  <path key="3" d="M18 58a32 34 0 0 1 64 0v34l-11-8-10 8-11-8-11 8-10-8-11 8Z" />,
  <path key="4" d="M50 24c8-4 18 1 19 10 10 0 17 10 13 19 6 7 3 19-6 21-2 10-13 14-21 9-8 6-20 2-22-8-10-1-15-13-9-21-5-9 1-20 11-20 1-8 8-13 15-10Z" />,
  <path key="5" d="M50 20 60 31l15-4 3 15 13 8-7 13 5 14-15 4-6 13-14-5-14 5-6-13-15-4 5-14-7-13 13-8 3-15 15 4Z" />,
];
const eyes = [
  <g key="0" fill={INK} stroke="none"><circle cx="38" cy="54" r="5" /><circle cx="62" cy="54" r="5" /></g>,
  <g key="1"><circle cx="38" cy="53" r="9" fill="#fff" /><circle cx="62" cy="53" r="9" fill="#fff" /><circle cx="40" cy="54" r="3" fill={INK} /><circle cx="64" cy="54" r="3" fill={INK} /></g>,
  <path key="2" fill="none" d="M31 56q7-10 14 0M55 56q7-10 14 0" />,
  <g key="3"><circle cx="38" cy="54" r="5" fill={INK} stroke="none" /><path fill="none" d="M55 55h14" /></g>,
  <g key="4"><rect x="25" y="45" width="21" height="16" rx="5" fill="#fff" /><rect x="54" y="45" width="21" height="16" rx="5" fill="#fff" /><path d="M46 52h8" /><circle cx="37" cy="53" r="2" fill={INK} /><circle cx="63" cy="53" r="2" fill={INK} /></g>,
  <g key="5"><circle cx="50" cy="51" r="12" fill="#fff" /><circle cx="50" cy="52" r="4" fill={INK} /></g>,
];
const mouths = [
  <path key="0" fill="none" d="M40 71q10 9 20 0" />,
  <path key="1" fill="#fff" d="M37 69h26q-3 13-13 13t-13-13Z" />,
  <path key="2" fill="none" d="M41 74h18" />,
  <circle key="3" cx="50" cy="75" r="5" fill={INK} />,
  <g key="4"><path fill="#ff6b81" d="M47 73h9v5a4.5 4.5 0 0 1-9 0Z" /><path fill="none" d="M39 72q11 5 22 0" /></g>,
  <path key="5" fill="none" d="M42 75q10 2 17-6" />,
];
const hats = [
  null,
  <path key="1" fill="#ffe48f" d="m31 30-4-21 13 9 10-14 10 14 13-9-4 21Z" />,
  <g key="2"><path fill="none" d="M50 26V11" /><circle cx="50" cy="9" r="6" fill="#ff6b81" /></g>,
  <g key="3"><path fill="#4431f5" d="M26 33q0-25 24-25t24 25Z" /><path fill="#4431f5" d="M70 27q18-1 21 6H26" /></g>,
  <g key="4"><path fill="#ff8fc4" d="M50 21 32 10v22ZM50 21l18-11v22Z" /><circle cx="50" cy="21" r="5" fill="#ff8fc4" /></g>,
  <g key="5"><path fill="none" strokeWidth="5" d="M18 55a32 37 0 0 1 64 0" /><rect x="10" y="48" width="13" height="21" rx="6" fill="#58bdfb" /><rect x="77" y="48" width="13" height="21" rx="6" fill="#58bdfb" /></g>,
  <g key="6"><path fill="#4ed69a" d="M50 5 68 32H32Z" /><circle cx="50" cy="6" r="4" fill="#fff" /></g>,
  <g key="7"><path fill="#5c6080" d="M35 5h30v24H35Z" /><path fill="#ff6b81" d="M35 21h30v8H35Z" /><path strokeWidth="6" d="M24 31h52" /></g>,
];

export const FEATURES = [
  { key: 'shape', label: 'Shape', options: ['Round', 'Block', 'Hexagon', 'Ghost', 'Cloud', 'Burst'] },
  { key: 'color', label: 'Colour', options: ['Violet', 'Green', 'Yellow', 'Coral', 'Blue', 'Pink', 'Lime', 'Grey'] },
  { key: 'eyes', label: 'Eyes', options: ['Dots', 'Wide', 'Happy', 'Wink', 'Glasses', 'One eye'] },
  { key: 'mouth', label: 'Mouth', options: ['Smile', 'Grin', 'Straight', 'Surprised', 'Tongue', 'Smirk'] },
  { key: 'hat', label: 'Hat', options: ['None', 'Crown', 'Antenna', 'Cap', 'Bow', 'Headphones', 'Party hat', 'Top hat'] },
] as const satisfies readonly { key: keyof AvatarConfig; label: string; options: readonly string[] }[];

export const PRESETS: AvatarConfig[] = [
  { shape: 0, color: 2, eyes: 1, mouth: 1, hat: 0 },
  { shape: 1, color: 4, eyes: 4, mouth: 2, hat: 2 },
  { shape: 3, color: 0, eyes: 0, mouth: 3, hat: 0 },
  { shape: 2, color: 1, eyes: 5, mouth: 0, hat: 3 },
  { shape: 4, color: 5, eyes: 2, mouth: 0, hat: 4 },
  { shape: 5, color: 3, eyes: 3, mouth: 5, hat: 1 },
];

export const randomAvatar = () =>
  Object.fromEntries(FEATURES.map((f) => [f.key, Math.floor(Math.random() * f.options.length)])) as unknown as AvatarConfig;

export function Avatar({ avatar, size = 40 }: { avatar: AvatarConfig; size?: number }) {
  return (
    <svg className="avatar" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true"
      stroke={INK} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      <g fill={COLORS[avatar.color]}>{shapes[avatar.shape]}</g>
      {/* Each part gets its own group: the lists reuse keys, which must not meet as siblings. */}
      <g>{hats[avatar.hat]}</g>
      <g>{eyes[avatar.eyes]}</g>
      <g>{mouths[avatar.mouth]}</g>
    </svg>
  );
}
