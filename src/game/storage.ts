import type { Game } from './types';

const KEY = 'plump:games:v1';

function canStore(): boolean {
  return typeof localStorage !== 'undefined';
}

/** Games newest-first. Corrupt storage is treated as empty rather than fatal. */
export function loadGames(): Game[] {
  if (!canStore()) return [];
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isGame).sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export function loadGame(id: string): Game | null {
  return loadGames().find((game) => game.id === id) ?? null;
}

export function saveGame(game: Game): void {
  if (!canStore()) return;
  const games = loadGames().filter((existing) => existing.id !== game.id);
  games.unshift(game);
  write(games);
}

export function deleteGame(id: string): void {
  if (!canStore()) return;
  write(loadGames().filter((game) => game.id !== id));
}

function write(games: Game[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(games));
  } catch {
    // Quota exceeded or private mode — the in-memory game keeps working.
  }
}

function isGame(value: unknown): value is Game {
  const game = value as Game;
  return (
    !!game &&
    typeof game.id === 'string' &&
    Array.isArray(game.players) &&
    Array.isArray(game.rounds) &&
    !!game.variant &&
    Array.isArray(game.variant.ladder) &&
    typeof game.currentRound === 'number'
  );
}
