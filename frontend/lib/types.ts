export interface AvatarConfig {
  shape: number;
  color: number;
  eyes: number;
  mouth: number;
  hat: number;
}
export interface Profile {
  name: string;
  avatar: AvatarConfig;
}
export interface PlayerState {
  id: string;
  name: string;
  avatar: AvatarConfig;
  online: boolean;
  rank: number;
  solved: number;
  tokens: number;
  attempts: number;
  round: { solved: boolean; tokens: number; attempts: number };
}
export interface PastRound {
  number: number;
  question: string;
  answer: string;
  solvedBy: number;
  best: { name: string; prompt: string; tokens: number } | null;
}
export interface Room {
  now: number;
  code: string;
  status: 'lobby' | 'generating' | 'playing' | 'reveal' | 'finished';
  category: string;
  rounds: number;
  roundSeconds: number;
  gameNo: number;
  currentRound: number;
  ownerId: string | null;
  /** The owner, when running the game on screen instead of playing. Never listed in players. */
  presenter: Pick<PlayerState, 'id' | 'name' | 'avatar' | 'online'> | null;
  error: string | null;
  nextAt: number | null;
  players: PlayerState[];
  round: { number: number; answer: string; endsAt: number } | null;
  history: PastRound[];
}
export interface Attempt {
  id: string;
  prompt: string;
  reply: string;
  tokens: number;
  outcome: 'solved' | 'wrong' | 'hedged' | 'empty';
  solved: boolean;
}
export interface Seat {
  code: string;
  playerId: string;
  token: string;
}
export const LIMITS = {
  minRounds: 3,
  maxRounds: 10,
  minMinutes: 1,
  maxMinutes: 10,
  promptChars: 200,
  attemptsPerRound: 10,
  nameChars: 20,
  categoryChars: 40,
} as const;
