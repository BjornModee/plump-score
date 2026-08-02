import { describe, expect, it } from 'vitest';
import { forcedFill, tricksAfter } from './fill';
import { createGame, gameReducer } from './reducer';
import { plumpsFor, sumOf, totalFor } from './score';
import type { Game, Player, PlayerId, Round } from './types';

function setup(names: string[], roundIndex = 0) {
  const game = createGame({ names });
  return { game, round: game.rounds[roundIndex]!, players: game.players, id: (i: number) => game.players[i]!.id };
}

function withTricks(round: Round, players: Player[], values: (number | null)[]): Round {
  const entries = { ...round.entries };
  players.forEach((player, index) => {
    entries[player.id] = { bid: entries[player.id]?.bid ?? null, tricks: values[index] ?? null };
  });
  return { ...round, entries };
}

describe('tricksAfter', () => {
  it('overlays the pending change on the round as it stands', () => {
    const { round, players, id } = setup(['A', 'B', 'C']);
    const filled = withTricks(round, players, [2, null, 1]);
    expect(tricksAfter(filled, players, id(1), 4)).toEqual({ [id(0)]: 2, [id(1)]: 4, [id(2)]: 1 });
  });

  it('can clear a value back to blank', () => {
    const { round, players, id } = setup(['A', 'B']);
    const filled = withTricks(round, players, [3, 5]);
    expect(tricksAfter(filled, players, id(0), null)[id(0)]).toBeNull();
  });
});

describe('forcedFill', () => {
  it('fills the last blank from the round total', () => {
    const { players, id } = setup(['A', 'B', 'C', 'D']);
    const tricks = { [id(0)]: 3, [id(1)]: 2, [id(2)]: 1, [id(3)]: null };
    expect(forcedFill(tricks, players, 8)).toEqual({ playerId: id(3), value: 2 });
  });

  it('fills zero when the others already took every trick', () => {
    const { players, id } = setup(['A', 'B']);
    expect(forcedFill({ [id(0)]: 5, [id(1)]: null }, players, 5)).toEqual({ playerId: id(1), value: 0 });
  });

  it('stays out of it while more than one player is blank', () => {
    const { players, id } = setup(['A', 'B', 'C']);
    expect(forcedFill({ [id(0)]: 1, [id(1)]: null, [id(2)]: null }, players, 6)).toBeNull();
  });

  it('does nothing once the round is fully entered', () => {
    const { players, id } = setup(['A', 'B']);
    expect(forcedFill({ [id(0)]: 3, [id(1)]: 2 }, players, 5)).toBeNull();
  });

  it('refuses to invent a negative remainder when the sheet is over-counted', () => {
    const { players, id } = setup(['A', 'B', 'C']);
    expect(forcedFill({ [id(0)]: 5, [id(1)]: 4, [id(2)]: null }, players, 6)).toBeNull();
  });
});

/**
 * Replays what the result screen does when the scorekeeper taps ✓ / ✗ / the
 * steppers, so the shortcut behaviour is covered without a DOM.
 */
function makeScreen(game: Game, roundIndex: number) {
  let state = game;
  const round = () => state.rounds[roundIndex]!;

  const fillLastBlank = (playerId: PlayerId, value: number | null) => {
    const forced = forcedFill(tricksAfter(round(), state.players, playerId, value), state.players, round().cardCount);
    if (forced) {
      state = gameReducer(state, {
        type: 'setTricks',
        round: roundIndex,
        playerId: forced.playerId,
        value: forced.value,
      });
    }
  };

  const setTricks = (playerId: PlayerId, value: number) => {
    const before = round();
    state = gameReducer(state, { type: 'setTricks', round: roundIndex, playerId, value });
    const forced = forcedFill(tricksAfter(before, state.players, playerId, value), state.players, before.cardCount);
    if (forced) {
      state = gameReducer(state, {
        type: 'setTricks',
        round: roundIndex,
        playerId: forced.playerId,
        value: forced.value,
      });
    }
  };

  return {
    get state() {
      return state;
    },
    setBid: (playerId: PlayerId, value: number) => {
      state = gameReducer(state, { type: 'setBid', round: roundIndex, playerId, value });
    },
    tapMade: (playerId: PlayerId) => setTricks(playerId, round().entries[playerId]?.bid ?? 0),
    tapMissed: (playerId: PlayerId) => {
      const entry = round().entries[playerId] ?? { bid: null, tricks: null };
      const bid = entry.bid ?? 0;
      if (entry.tricks !== null && entry.tricks !== bid) return;
      if (entry.tricks !== null) {
        state = gameReducer(state, { type: 'setTricks', round: roundIndex, playerId, value: null });
      }
      fillLastBlank(playerId, null);
    },
    step: setTricks,
  };
}

describe('result screen shortcuts', () => {
  it('auto-fills the last player once everyone else has tapped ✓', () => {
    const game = createGame({ names: ['Anna', 'Björn', 'Cissi', 'David'] });
    const screen = makeScreen(game, 0); // 10 cards
    const [anna, bjorn, cissi, david] = game.players.map((p) => p.id);

    screen.setBid(anna!, 3);
    screen.setBid(bjorn!, 2);
    screen.setBid(cissi!, 1);
    screen.setBid(david!, 5);

    screen.tapMade(anna!);
    screen.tapMade(bjorn!);
    screen.tapMade(cissi!);

    const round = screen.state.rounds[0]!;
    expect(round.entries[david!]!.tricks).toBe(4);
    expect(sumOf(round, 'tricks')).toBe(10);
    expect(plumpsFor(screen.state, david!)).toBe(1);
    expect(totalFor(screen.state, anna!)).toBe(13);
  });

  it('resolves a ✗ tap when everyone else is already accounted for', () => {
    const game = createGame({ names: ['Anna', 'Björn'] });
    const screen = makeScreen(game, 9); // 1 card
    const [anna, bjorn] = game.players.map((p) => p.id);

    screen.setBid(anna!, 1);
    screen.setBid(bjorn!, 1);
    screen.step(anna!, 1);

    // Björn is auto-filled to 0 by Anna's entry; tapping ✗ must not undo that.
    expect(screen.state.rounds[9]!.entries[bjorn!]!.tricks).toBe(0);
    screen.tapMissed(bjorn!);
    expect(screen.state.rounds[9]!.entries[bjorn!]!.tricks).toBe(0);
  });

  it('clears a number that contradicts a ✗ tap instead of leaving it standing', () => {
    const game = createGame({ names: ['Anna', 'Björn', 'Cissi'] });
    const screen = makeScreen(game, 0);
    const [anna, bjorn, cissi] = game.players.map((p) => p.id);

    screen.setBid(anna!, 4);
    screen.setBid(bjorn!, 3);
    screen.setBid(cissi!, 2);

    screen.tapMade(anna!); // Anna: 4
    expect(screen.state.rounds[0]!.entries[anna!]!.tricks).toBe(4);

    // Scorekeeper corrects themselves: Anna actually plumped.
    screen.tapMissed(anna!);
    expect(screen.state.rounds[0]!.entries[anna!]!.tricks).toBeNull();
  });

  it('lets the forced remainder overrule a ✗ tap when the arithmetic disagrees', () => {
    const game = createGame({ names: ['Anna', 'Björn'] });
    const screen = makeScreen(game, 0); // 10 cards
    const [anna, bjorn] = game.players.map((p) => p.id);

    screen.setBid(anna!, 4);
    screen.setBid(bjorn!, 6);
    screen.step(bjorn!, 6); // forces Anna to 4 — exactly her bid

    screen.tapMissed(anna!);
    // Anna's 4 matches her bid, so ✗ clears it and the remainder puts it back.
    expect(screen.state.rounds[0]!.entries[anna!]!.tricks).toBe(4);
    expect(plumpsFor(screen.state, anna!)).toBe(0);
  });

  it('does not auto-fill while two players are still blank', () => {
    const game = createGame({ names: ['A', 'B', 'C'] });
    const screen = makeScreen(game, 0);
    const [a, b, c] = game.players.map((p) => p.id);

    screen.setBid(a!, 4);
    screen.setBid(b!, 3);
    screen.setBid(c!, 3);
    screen.tapMade(a!);

    expect(screen.state.rounds[0]!.entries[b!]!.tricks).toBeNull();
    expect(screen.state.rounds[0]!.entries[c!]!.tricks).toBeNull();
  });
});
