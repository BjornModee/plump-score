import { DEFAULT_LADDER_MODE } from './types';
import type { LadderMode } from './types';

export const MIN_PLAYERS = 2;
export const DECK_SIZE = 52;

/**
 * The deck is the only limit on table size. At 52 players everyone gets one
 * card, the ladder is [1], and the game is a single round — past that there is
 * nothing left to deal.
 */
export const MAX_PLAYERS = DECK_SIZE;

const PREFERRED_START = 10;

/**
 * Most cards the table can physically be dealt — purely what the deck allows.
 * 2 players can start at 26, 7 at 7, 52 at 1.
 */
export function maxStartFor(playerCount: number): number {
  return Math.max(1, Math.floor(DECK_SIZE / playerCount));
}

/** Where the ladder starts unless the table says otherwise: 10, or the deck limit. */
export function defaultStartFor(playerCount: number): number {
  return Math.min(PREFERRED_START, maxStartFor(playerCount));
}

/** Cards needed to deal a round — the check behind the setup screen's warning. */
export function cardsNeeded(playerCount: number, start: number): number {
  return playerCount * start;
}

export function canDeal(playerCount: number, start: number): boolean {
  return Number.isInteger(start) && start >= 1 && cardsNeeded(playerCount, start) <= DECK_SIZE;
}

/**
 * Build the round ladder. 'down' counts down to a single card; 'downUp' walks
 * back up to the start without repeating the single-card round.
 */
export function buildLadder(
  playerCount: number,
  mode: LadderMode = DEFAULT_LADDER_MODE,
  start?: number,
): number[] {
  const top = clampStart(start ?? defaultStartFor(playerCount), playerCount);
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

/**
 * Förhand — the seat left of the dealer. Bids first and leads the first trick.
 */
export function forehandIndexFor(dealerIndex: number, playerCount: number): number {
  return playerCount > 0 ? (dealerIndex + 1) % playerCount : 0;
}
