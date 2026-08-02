import type { Entry, Game, PlayerId, Round, Variant } from './types';

/**
 * The single source of truth for points. Scores are never stored — every total
 * in the app is derived from this, which is what makes editing a past round a
 * one-liner instead of a migration.
 */
export function scoreEntry(bid: number, tricks: number, variant: Variant): number {
  if (bid === tricks) {
    if (bid === 0) return variant.zeroBidPoints;
    // 'times' pays 10 per trick: bid 3 → 30. Games saved before this rule
    // existed have no exactScoring and keep the original 10 + tricks.
    return variant.exactScoring === 'times' ? 10 * tricks : 10 + tricks;
  }
  if (variant.missScoring === 'plump') return 0;
  return -variant.minusPerTrick * Math.abs(bid - tricks);
}

/** A missed bid is a plump, whichever way the miss is scored. */
export function isPlump(entry: Entry): boolean {
  if (entry.bid === null || entry.tricks === null) return false;
  return entry.bid !== entry.tricks;
}

export function isComplete(entry: Entry | undefined): entry is Entry & { bid: number; tricks: number } {
  return !!entry && entry.bid !== null && entry.tricks !== null;
}

/** Points for one entry, or null while the round is still being filled in. */
export function scoreOf(entry: Entry | undefined, variant: Variant): number | null {
  if (!isComplete(entry)) return null;
  return scoreEntry(entry.bid, entry.tricks, variant);
}

/** Running total for one player through `throughRound` (inclusive). */
export function totalFor(game: Game, playerId: PlayerId, throughRound = game.rounds.length - 1): number {
  let sum = 0;
  for (let i = 0; i <= throughRound && i < game.rounds.length; i++) {
    const points = scoreOf(game.rounds[i]?.entries[playerId], game.variant);
    if (points !== null) sum += points;
  }
  return sum;
}

export function totals(game: Game, throughRound?: number): Record<PlayerId, number> {
  const out: Record<PlayerId, number> = {};
  for (const player of game.players) out[player.id] = totalFor(game, player.id, throughRound);
  return out;
}

export function plumpsFor(game: Game, playerId: PlayerId): number {
  let count = 0;
  for (const round of game.rounds) {
    const entry = round.entries[playerId];
    if (entry && isPlump(entry)) count++;
  }
  return count;
}

export type Standing = {
  playerId: PlayerId;
  name: string;
  points: number;
  plumps: number;
  /** 1-based; players on equal points share a rank. */
  rank: number;
};

/** Final standings: most points wins, fewest plumps breaks a tie. */
export function standings(game: Game): Standing[] {
  const rows = game.players.map((player) => ({
    playerId: player.id,
    name: player.name,
    points: totalFor(game, player.id),
    plumps: plumpsFor(game, player.id),
    rank: 0,
  }));

  rows.sort((a, b) => b.points - a.points || a.plumps - b.plumps || a.name.localeCompare(b.name, 'sv'));

  rows.forEach((row, index) => {
    const previous = rows[index - 1];
    row.rank =
      previous && previous.points === row.points && previous.plumps === row.plumps ? previous.rank : index + 1;
  });

  return rows;
}

/** Sum of bids (or tricks) entered so far in a round. */
export function sumOf(round: Round, field: 'bid' | 'tricks'): number {
  return Object.values(round.entries).reduce((sum, entry) => sum + (entry[field] ?? 0), 0);
}

export function allSet(round: Round, players: { id: PlayerId }[], field: 'bid' | 'tricks'): boolean {
  return players.every((player) => round.entries[player.id]?.[field] !== null && round.entries[player.id]?.[field] !== undefined);
}
