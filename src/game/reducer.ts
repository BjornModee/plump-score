import { buildLadder, dealerIndexFor } from './ladder';
import { DEFAULT_LADDER_MODE, DEFAULT_VARIANT } from './types';
import type { Game, LadderMode, Player, PlayerId, Round, Variant } from './types';

export type Action =
  | { type: 'setBid'; round: number; playerId: PlayerId; value: number | null }
  | { type: 'setTricks'; round: number; playerId: PlayerId; value: number | null }
  | { type: 'startRound' }
  | { type: 'backToBidding' }
  | { type: 'confirmRound' }
  | { type: 'gotoRound'; round: number }
  | { type: 'replace'; game: Game };

export function newId(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function emptyRound(cardCount: number, dealerIndex: number, players: Player[]): Round {
  const entries: Round['entries'] = {};
  for (const player of players) entries[player.id] = { bid: null, tricks: null };
  return { cardCount, dealerIndex, entries };
}

export function buildRounds(players: Player[], ladder: number[]): Round[] {
  return ladder.map((cardCount, index) =>
    emptyRound(cardCount, dealerIndexFor(index, players.length), players),
  );
}

export type NewGameInput = {
  names: string[];
  variant?: Partial<Omit<Variant, 'ladder'>>;
  ladderMode?: LadderMode;
  ladderStart?: number;
};

export function createGame({ names, variant, ladderMode = DEFAULT_LADDER_MODE, ladderStart }: NewGameInput): Game {
  const players: Player[] = names.map((name, index) => ({
    id: newId(),
    name: name.trim() || `Spelare ${index + 1}`,
  }));
  const ladder = buildLadder(players.length, ladderMode, ladderStart);
  const now = Date.now();

  return {
    id: newId(),
    createdAt: now,
    updatedAt: now,
    players,
    variant: { ...DEFAULT_VARIANT, ...variant, ladder },
    rounds: buildRounds(players, ladder),
    currentRound: 0,
    phase: 'bidding',
  };
}

/** Same players, same house rules, fresh sheet. */
export function rematch(game: Game): Game {
  const now = Date.now();
  return {
    ...game,
    id: newId(),
    createdAt: now,
    updatedAt: now,
    rounds: buildRounds(game.players, game.variant.ladder),
    currentRound: 0,
    phase: 'bidding',
  };
}

function clamp(value: number, max: number): number {
  return Math.max(0, Math.min(Math.round(value), max));
}

function withEntry(
  game: Game,
  roundIndex: number,
  playerId: PlayerId,
  patch: { bid?: number | null; tricks?: number | null },
): Game {
  const round = game.rounds[roundIndex];
  if (!round || !game.players.some((p) => p.id === playerId)) return game;

  const current = round.entries[playerId] ?? { bid: null, tricks: null };
  const next = { ...current };
  if ('bid' in patch) next.bid = patch.bid === null ? null : clamp(patch.bid!, round.cardCount);
  if ('tricks' in patch) next.tricks = patch.tricks === null ? null : clamp(patch.tricks!, round.cardCount);

  const rounds = game.rounds.slice();
  rounds[roundIndex] = { ...round, entries: { ...round.entries, [playerId]: next } };
  return { ...game, rounds, updatedAt: Date.now() };
}

/**
 * Reducer for the island, where there is no game until setup finishes or a
 * saved one loads. 'replace' has to be handled before the null check — it is
 * the action that installs the game in the first place.
 */
export function sessionReducer(game: Game | null, action: Action): Game | null {
  if (action.type === 'replace') return action.game;
  return game ? gameReducer(game, action) : game;
}

export function gameReducer(game: Game, action: Action): Game {
  switch (action.type) {
    case 'setBid':
      return withEntry(game, action.round, action.playerId, { bid: action.value });

    case 'setTricks':
      return withEntry(game, action.round, action.playerId, { tricks: action.value });

    case 'startRound':
      if (game.phase !== 'bidding') return game;
      return { ...game, phase: 'result', updatedAt: Date.now() };

    case 'backToBidding':
      if (game.phase !== 'result') return game;
      return { ...game, phase: 'bidding', updatedAt: Date.now() };

    case 'confirmRound': {
      if (game.phase !== 'result') return game;
      const isLast = game.currentRound >= game.rounds.length - 1;
      return {
        ...game,
        currentRound: isLast ? game.currentRound : game.currentRound + 1,
        phase: isLast ? 'finished' : 'bidding',
        updatedAt: Date.now(),
      };
    }

    case 'gotoRound': {
      const round = Math.max(0, Math.min(action.round, game.rounds.length - 1));
      return { ...game, currentRound: round, phase: 'bidding', updatedAt: Date.now() };
    }

    case 'replace':
      return action.game;

    default:
      return game;
  }
}
