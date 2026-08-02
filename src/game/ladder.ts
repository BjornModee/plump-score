import type { LadderMode } from './types';

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 7;
const DECK_SIZE = 52;
const PREFERRED_START = 10;

/**
 * Highest card count a table can actually deal: 10 normally, capped by the deck
 * for 6 players (8) and 7 players (7).
 */
export function maxStartFor(playerCount: number): number {
  return Math.max(1, Math.min(PREFERRED_START, Math.floor(DECK_SIZE / playerCount)));
}

/**
 * Build the round ladder. 'down' is 10→1; 'downUp' walks back up to the start
 * without repeating the single-card round.
 */
export function buildLadder(playerCount: number, mode: LadderMode = 'down', start?: number): number[] {
  const top = clampStart(start ?? maxStartFor(playerCount), playerCount);
  const down: number[] = [];
  for (let cards = top; cards >= 1; cards--) down.push(cards);
  if (mode === 'down') return down;

  const up: number[] = [];
  for (let cards = 2; cards <= top; cards++) up.push(cards);
  return [...down, ...up];
}

export function clampStart(start: number, playerCount: number): number {
  return Math.max(1, Math.min(Math.floor(start), maxStartFor(playerCount)));
}

/** The dealer rotates one seat per round. */
export function dealerIndexFor(roundIndex: number, playerCount: number): number {
  return playerCount > 0 ? roundIndex % playerCount : 0;
}
