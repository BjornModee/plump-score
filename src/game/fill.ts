import type { Player, PlayerId, Round } from './types';

export type TrickMap = Record<PlayerId, number | null>;

/** The round's tricks as they would look after one player's value changes. */
export function tricksAfter(
  round: Round,
  players: Player[],
  playerId: PlayerId,
  value: number | null,
): TrickMap {
  const out: TrickMap = {};
  for (const player of players) {
    out[player.id] = player.id === playerId ? value : round.entries[player.id]?.tricks ?? null;
  }
  return out;
}

/**
 * When exactly one player is still blank, the round's card count fixes their
 * number. Returns that assignment, or null when the sheet is still ambiguous.
 */
export function forcedFill(
  tricks: TrickMap,
  players: Player[],
  cardCount: number,
): { playerId: PlayerId; value: number } | null {
  const blanks = players.filter((player) => tricks[player.id] === null || tricks[player.id] === undefined);
  if (blanks.length !== 1) return null;

  let taken = 0;
  for (const player of players) taken += tricks[player.id] ?? 0;

  const remaining = cardCount - taken;
  if (remaining < 0 || remaining > cardCount) return null;

  return { playerId: blanks[0]!.id, value: remaining };
}
