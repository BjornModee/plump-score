import { describe, expect, it } from 'vitest';
import { createGame, gameReducer, rematch, sessionReducer } from './reducer';
import { plumpsFor, standings, totalFor } from './score';
import type { Action } from './reducer';
import type { Game } from './types';

function run(game: Game, actions: Action[]): Game {
  return actions.reduce(gameReducer, game);
}

describe('createGame', () => {
  it('lays out the whole ladder up front with rotating dealers', () => {
    const game = createGame({ names: ['Anna', 'Björn', 'Cissi'], ladderMode: 'down' });
    expect(game.rounds).toHaveLength(10);
    expect(game.rounds.map((r) => r.cardCount)).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
    expect(game.rounds.slice(0, 4).map((r) => r.dealerIndex)).toEqual([0, 1, 2, 0]);
    expect(game.phase).toBe('bidding');
    expect(game.currentRound).toBe(0);
  });

  it('runs down and back up unless told otherwise', () => {
    const game = createGame({ names: ['Anna', 'Björn', 'Cissi'] });
    expect(game.rounds).toHaveLength(19);
    expect(game.rounds.map((r) => r.cardCount)).toEqual([
      10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);
    // The deal keeps rotating straight through the turn at the bottom.
    expect(game.rounds.map((r) => r.dealerIndex).slice(8, 12)).toEqual([2, 0, 1, 2]);
  });

  it('gives every player an empty entry in every round', () => {
    const game = createGame({ names: ['A', 'B'] });
    for (const round of game.rounds) {
      for (const player of game.players) {
        expect(round.entries[player.id]).toEqual({ bid: null, tricks: null });
      }
    }
  });

  it('falls back to a numbered name for a blank entry', () => {
    const game = createGame({ names: ['Anna', '  '] });
    expect(game.players[1]!.name).toBe('Spelare 2');
  });

  it('applies house rules over the defaults', () => {
    const game = createGame({ names: ['A', 'B'], variant: { zeroBidPoints: 5, missScoring: 'minus' } });
    expect(game.variant.zeroBidPoints).toBe(5);
    expect(game.variant.missScoring).toBe('minus');
    expect(game.variant.minusPerTrick).toBe(3);
  });
});

describe('entry actions', () => {
  it('clamps a bid to the round card count', () => {
    const game = createGame({ names: ['A', 'B'], ladderMode: 'down' });
    const player = game.players[0]!.id;
    const last = game.rounds.length - 1; // 1 card
    const next = run(game, [
      { type: 'setBid', round: last, playerId: player, value: 9 },
      { type: 'setTricks', round: last, playerId: player, value: -3 },
    ]);
    expect(next.rounds[last]!.entries[player]).toEqual({ bid: 1, tricks: 0 });
  });

  it('clears an entry back to null', () => {
    const game = createGame({ names: ['A', 'B'] });
    const player = game.players[0]!.id;
    const next = run(game, [
      { type: 'setBid', round: 0, playerId: player, value: 4 },
      { type: 'setBid', round: 0, playerId: player, value: null },
    ]);
    expect(next.rounds[0]!.entries[player]!.bid).toBeNull();
  });

  it('ignores writes for unknown players and rounds', () => {
    const game = createGame({ names: ['A', 'B'] });
    expect(gameReducer(game, { type: 'setBid', round: 0, playerId: 'ghost', value: 2 })).toBe(game);
    expect(gameReducer(game, { type: 'setBid', round: 99, playerId: game.players[0]!.id, value: 2 })).toBe(game);
  });
});

describe('phase flow', () => {
  it('walks bidding → result → next round', () => {
    const game = createGame({ names: ['A', 'B'] });
    const afterStart = gameReducer(game, { type: 'startRound' });
    expect(afterStart.phase).toBe('result');

    const afterConfirm = gameReducer(afterStart, { type: 'confirmRound' });
    expect(afterConfirm.phase).toBe('bidding');
    expect(afterConfirm.currentRound).toBe(1);
  });

  it('can step back from result to bidding', () => {
    const game = createGame({ names: ['A', 'B'] });
    const next = run(game, [{ type: 'startRound' }, { type: 'backToBidding' }]);
    expect(next.phase).toBe('bidding');
    expect(next.currentRound).toBe(0);
  });

  it('ignores transitions that do not belong to the current phase', () => {
    const game = createGame({ names: ['A', 'B'] });
    expect(gameReducer(game, { type: 'confirmRound' })).toBe(game);
    expect(gameReducer(game, { type: 'backToBidding' })).toBe(game);
  });

  it('finishes after the last round instead of running off the ladder', () => {
    let game = createGame({ names: ['A', 'B'] });
    for (let round = 0; round < game.rounds.length; round++) {
      game = run(game, [{ type: 'startRound' }, { type: 'confirmRound' }]);
    }
    expect(game.phase).toBe('finished');
    expect(game.currentRound).toBe(game.rounds.length - 1);
  });

  it('jumps to a past round and clamps out-of-range targets', () => {
    const game = createGame({ names: ['A', 'B'], ladderMode: 'down' });
    expect(gameReducer(game, { type: 'gotoRound', round: 4 }).currentRound).toBe(4);
    expect(gameReducer(game, { type: 'gotoRound', round: 99 }).currentRound).toBe(9);
    expect(gameReducer(game, { type: 'gotoRound', round: -2 }).currentRound).toBe(0);
  });
});

describe('a full simulated game', () => {
  /** Everyone bids the round number mod cards; player 0 always makes it. */
  function playFullGame(names: string[]): Game {
    let game = createGame({ names });
    for (let round = 0; round < game.rounds.length; round++) {
      const cards = game.rounds[round]!.cardCount;
      game.players.forEach((player, index) => {
        const bid = index === 0 ? Math.min(1, cards) : 0;
        game = gameReducer(game, { type: 'setBid', round, playerId: player.id, value: bid });
      });
      game = gameReducer(game, { type: 'startRound' });
      game.players.forEach((player, index) => {
        // Player 0 takes the trick they bid; the rest split what is left, badly.
        const taken = index === 0 ? Math.min(1, cards) : index === 1 ? Math.max(0, cards - 1) : 0;
        game = gameReducer(game, { type: 'setTricks', round, playerId: player.id, value: taken });
      });
      game = gameReducer(game, { type: 'confirmRound' });
    }
    return game;
  }

  it('ends finished with a consistent sheet', () => {
    const game = playFullGame(['Anna', 'Björn', 'Cissi']);
    expect(game.phase).toBe('finished');
    for (const round of game.rounds) {
      for (const player of game.players) {
        const entry = round.entries[player.id]!;
        expect(entry.bid).not.toBeNull();
        expect(entry.tricks).not.toBeNull();
      }
    }
  });

  it('scores the always-right player top of the table', () => {
    const game = playFullGame(['Anna', 'Björn', 'Cissi']);
    const table = standings(game);
    expect(table[0]!.name).toBe('Anna');
    expect(table[0]!.plumps).toBe(0);
    // Every round is bid-1-take-1, worth 11p, the whole way down and back up.
    expect(game.rounds).toHaveLength(19);
    expect(table[0]!.points).toBe(game.rounds.length * 11);
  });

  it('keeps a mid-game edit of an earlier round consistent', () => {
    let game = playFullGame(['Anna', 'Björn', 'Cissi']);
    const anna = game.players[0]!;
    const before = totalFor(game, anna.id);

    game = gameReducer(game, { type: 'setTricks', round: 2, playerId: anna.id, value: 0 });

    expect(totalFor(game, anna.id)).toBe(before - 11);
    expect(plumpsFor(game, anna.id)).toBe(1);
    expect(game.phase).toBe('finished');
    expect(game.currentRound).toBe(game.rounds.length - 1);
  });
});

describe('rematch', () => {
  it('keeps players and house rules but wipes the sheet', () => {
    let game = createGame({ names: ['Anna', 'Björn'], variant: { zeroBidPoints: 5 } });
    game = gameReducer(game, { type: 'setBid', round: 0, playerId: game.players[0]!.id, value: 3 });

    const next = rematch(game);
    expect(next.id).not.toBe(game.id);
    expect(next.players).toEqual(game.players);
    expect(next.variant).toEqual(game.variant);
    expect(next.currentRound).toBe(0);
    expect(next.phase).toBe('bidding');
    expect(next.rounds[0]!.entries[game.players[0]!.id]).toEqual({ bid: null, tricks: null });
  });
});

describe('sessionReducer — the island starts with no game at all', () => {
  it('installs the game created by the setup screen', () => {
    const created = createGame({ names: ['Anna', 'Björn'] });
    expect(sessionReducer(null, { type: 'replace', game: created })).toBe(created);
  });

  it('installs a game resumed from storage', () => {
    const saved = createGame({ names: ['Anna', 'Björn'] });
    const restored: Game = JSON.parse(JSON.stringify(saved));
    expect(sessionReducer(null, { type: 'replace', game: restored })).toEqual(saved);
  });

  it('ignores gameplay actions until a game exists', () => {
    expect(sessionReducer(null, { type: 'startRound' })).toBeNull();
    expect(sessionReducer(null, { type: 'setBid', round: 0, playerId: 'x', value: 1 })).toBeNull();
  });

  it('delegates to the game reducer once there is a game', () => {
    const game = createGame({ names: ['Anna', 'Björn'] });
    expect(sessionReducer(game, { type: 'startRound' })!.phase).toBe('result');
  });

  it('swaps one game for another on rematch', () => {
    const first = createGame({ names: ['Anna', 'Björn'] });
    const second = rematch(first);
    expect(sessionReducer(first, { type: 'replace', game: second })).toBe(second);
  });
});

describe('resume from persisted state', () => {
  it('survives a JSON round-trip and keeps playing', () => {
    let game = createGame({ names: ['Anna', 'Björn'] });
    game = run(game, [
      { type: 'setBid', round: 0, playerId: game.players[0]!.id, value: 4 },
      { type: 'setBid', round: 0, playerId: game.players[1]!.id, value: 2 },
      { type: 'startRound' },
    ]);

    const restored: Game = JSON.parse(JSON.stringify(game));
    expect(restored).toEqual(game);

    const resumed = run(restored, [
      { type: 'setTricks', round: 0, playerId: restored.players[0]!.id, value: 4 },
      { type: 'setTricks', round: 0, playerId: restored.players[1]!.id, value: 6 },
      { type: 'confirmRound' },
    ]);

    expect(resumed.phase).toBe('bidding');
    expect(resumed.currentRound).toBe(1);
    expect(totalFor(resumed, restored.players[0]!.id)).toBe(14);
    expect(totalFor(resumed, restored.players[1]!.id)).toBe(0);
  });
});
