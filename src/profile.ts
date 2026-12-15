import type { Difficulty } from './const';

export interface WL { w: number; l: number }

export interface MatchRecord {
  at: string; // ISO date
  fighter: string;
  opponent: string;
  difficulty: Difficulty;
  won: boolean;
  score: string; // e.g. "2-1"
}

export interface Profile {
  version: 1;
  id: string;
  username: string;
  createdAt: string;
  tutorialDone: boolean;
  wins: number;
  losses: number;
  byFighter: Record<string, WL>;
  byDifficulty: Record<string, WL>;
  history: MatchRecord[]; // newest first, capped
  lan: WL; // LAN versus, kept apart from the CPU record
}

const KEY = 'lantern-fist.profile';
const HISTORY_MAX = 20;

// randomUUID only exists on secure origins (https / localhost); fall back for plain-http LAN play.
const newId = () =>
  typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

export function createProfile(username: string): Profile {
  return {
    version: 1, id: newId(), username, createdAt: new Date().toISOString(), tutorialDone: false,
    wins: 0, losses: 0, byFighter: {}, byDifficulty: {}, history: [], lan: { w: 0, l: 0 },
  };
}

/** Returns null when there is no profile yet or the stored data is unreadable. */
export function loadProfile(): Profile | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (!raw || typeof raw.id !== 'string' || typeof raw.username !== 'string') return null;
    // merge over defaults so older/partial saves still load
    return { ...createProfile(raw.username), ...raw };
  } catch {
    return null;
  }
}

export function saveProfile(p: Profile) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // storage full or blocked (private mode): the game still works, records just won't persist
  }
}

export function recordLan(p: Profile, won: boolean) {
  won ? p.lan.w++ : p.lan.l++;
  saveProfile(p);
}

export function recordMatch(p: Profile, r: MatchRecord) {
  const bump = (map: Record<string, WL>, k: string) => {
    map[k] ??= { w: 0, l: 0 };
    r.won ? map[k].w++ : map[k].l++;
  };
  r.won ? p.wins++ : p.losses++;
  bump(p.byFighter, r.fighter);
  bump(p.byDifficulty, r.difficulty);
  p.history = [r, ...p.history].slice(0, HISTORY_MAX);
  saveProfile(p);
}
