import { DEFAULT_RULES, type Player, type Rules } from "./core/index.ts";

export const RANK_RULES: Rules = { ...DEFAULT_RULES, matchPlyLimit: 80 };
export const DAILY_SIDES: Player[] = ["X", "O", "X"];
export const LEVELS = ["正常", "困难"] as const;
export type RankLevel = (typeof LEVELS)[number];
export const WIN_POINTS: Record<RankLevel, number> = { 正常: 3, 困难: 4 };
export const DRAW_POINTS = 1;
export type Outcome = "win" | "draw" | "loss" | "resigned";
export function points(game: RankGame) {
  if (game.outcome === "win") return WIN_POINTS[game.difficulty];
  return game.outcome === "draw" ? DRAW_POINTS : 0;
}
export interface RankGame {
  id: string;
  day: string;
  number: number;
  human: Player;
  difficulty: RankLevel;
  moves: number[];
  outcome: Outcome | null;
}
export interface Standing {
  name: string;
  place: number;
  points: number;
  wins: number;
  draws: number;
  losses: number;
  winningPlies: number;
}
export interface Hall {
  signedIn?: boolean;
  day: string;
  leaders: Standing[];
  account: {
    name: string;
    standing: Standing | null;
    games: RankGame[];
  } | null;
}
export interface Requests {
  hall: undefined;
  google: { credential: string };
  login: { name: string; password: string };
  register: { name: string; password?: string };
  password: { player: string; password: string; next: string };
  logout: { player: string };
  start: { player: string; day: string; number: number; difficulty: RankLevel };
  move: { id: string; ply: number; cell: number };
  resign: { id: string; ply: number };
}
