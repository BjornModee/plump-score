import { describe, expect, it } from 'vitest';
import { isPlump, plumpsFor, scoreEntry, scoreOf, standings, sumOf, totalFor } from './score';
import { createGame, gameReducer } from './reducer';
import { buildLadder } from './ladder';
import type { Game, Variant } from './types';

const plumpVariant: Variant = {
  exactScoring: 'plus',
  zeroBidPoints: 10,
  missScoring: 'plump',
  minusPerTrick: 3,
  ladder: buildLadder(4),
  dealerRuleWarning: false,
};

const minusVariant: Variant = { ...plumpVariant, missScoring: 'minus', minusPerTrick: 3 };
const fiveZeroVariant: Variant = { ...plumpVariant, zeroBidPoints: 5 };
const timesVariant: Variant = { ...plumpVariant, exactScoring: 'times' };

describe('scoreEntry — exact bids', () => {
  it('awards 10 + tricks taken', () => {
    expect(scoreEntry(4, 4, plumpVariant)).toBe(14);
    expect(scoreEntry(1, 1, plumpVariant)).toBe(11);
    expect(scoreEntry(10, 10, plumpVariant)).toBe(20);
  });

  it('awards the zero-bid points for a made nil', () => {
    expect(scoreEntry(0, 0, plumpVariant)).toBe(10);
    expect(scoreEntry(0, 0, fiveZeroVariant)).toBe(5);
    expect(scoreEntry(0, 0, { ...plumpVariant, zeroBidPoints: 7 })).toBe(7);
  });

  it('scores exact bids identically under every miss rule', () => {
    for (let n = 0; n <= 10; n++) {
      expect(scoreEntry(n, n, plumpVariant)).toBe(scoreEntry(n, n, minusVariant));
    }
  });
});

describe('scoreEntry — the 10 × stick house rule', () => {
  it('pays ten per trick instead of ten plus tricks', () => {
    expect(scoreEntry(3, 3, timesVariant)).toBe(30);
    expect(scoreEntry(5, 5, timesVariant)).toBe(50);
    expect(scoreEntry(1, 1, timesVariant)).toBe(10);
  });

  it('leaves the zero bid to its own rule', () => {
    expect(scoreEntry(0, 0, timesVariant)).toBe(10);
    expect(scoreEntry(0, 0, { ...timesVariant, zeroBidPoints: 5 })).toBe(5);
  });

  it('changes nothing about missing the bid', () => {
    expect(scoreEntry(3, 2, timesVariant)).toBe(0);
    expect(scoreEntry(3, 2, { ...timesVariant, missScoring: 'minus' })).toBe(-3);
  });

  it('overtakes the additive rule from bid two upwards', () => {
    expect(scoreEntry(1, 1, timesVariant)).toBeLessThan(scoreEntry(1, 1, plumpVariant));
    expect(scoreEntry(2, 2, timesVariant)).toBeGreaterThan(scoreEntry(2, 2, plumpVariant));
    for (let bid = 2; bid <= 10; bid++) {
      expect(scoreEntry(bid, bid, timesVariant)).toBe(10 * bid);
    }
  });

  it('keeps games saved before the rule existed on the additive scale', () => {
    // Older saved variants have no exactScoring field at all.
    const legacy = { ...plumpVariant } as Partial<Variant>;
    delete legacy.exactScoring;
    expect(scoreEntry(4, 4, legacy as Variant)).toBe(14);
    expect(scoreEntry(0, 0, legacy as Variant)).toBe(10);
  });
});

describe('scoreEntry — missed bids', () => {
  it('gives zero under the plump rule, in both directions', () => {
    expect(scoreEntry(3, 2, plumpVariant)).toBe(0);
    expect(scoreEntry(2, 5, plumpVariant)).toBe(0);
    expect(scoreEntry(0, 1, plumpVariant)).toBe(0);
  });

  it('deducts per trick off under the minus rule', () => {
    expect(scoreEntry(3, 2, minusVariant)).toBe(-3);
    expect(scoreEntry(3, 0, minusVariant)).toBe(-9);
    expect(scoreEntry(0, 2, minusVariant)).toBe(-6);
    expect(scoreEntry(1, 4, { ...minusVariant, minusPerTrick: 5 })).toBe(-15);
  });

  it('is symmetric in over- and under-tricking', () => {
    expect(scoreEntry(5, 3, minusVariant)).toBe(scoreEntry(3, 5, minusVariant));
  });
});

describe('scoreEntry — every variant combination', () => {
  const zeroPoints = [10, 5, 7];
  const exactRules: Variant['exactScoring'][] = ['plus', 'times'];
  const missRules: Variant['missScoring'][] = ['plump', 'minus'];
  const perTrick = [1, 3, 5];

  it('never awards points for a miss under the plump rule, and never positive points under minus', () => {
    for (const zeroBidPoints of zeroPoints) {
      for (const exactScoring of exactRules) {
        for (const missScoring of missRules) {
          for (const minusPerTrick of perTrick) {
            const variant: Variant = {
              ...plumpVariant,
              zeroBidPoints,
              exactScoring,
              missScoring,
              minusPerTrick,
            };
            for (let bid = 0; bid <= 10; bid++) {
              for (let tricks = 0; tricks <= 10; tricks++) {
                const points = scoreEntry(bid, tricks, variant);
                if (bid === tricks) {
                  const made = exactScoring === 'times' ? 10 * tricks : 10 + tricks;
                  expect(points).toBe(bid === 0 ? zeroBidPoints : made);
                } else if (missScoring === 'plump') {
                  expect(points).toBe(0);
                } else {
                  expect(points).toBe(-minusPerTrick * Math.abs(bid - tricks));
                  expect(points).toBeLessThan(0);
                }
              }
            }
          }
        }
      }
    }
  });
});

describe('isPlump', () => {
  it('marks any miss as a plump and nothing else', () => {
    expect(isPlump({ bid: 2, tricks: 3 })).toBe(true);
    expect(isPlump({ bid: 0, tricks: 1 })).toBe(true);
    expect(isPlump({ bid: 2, tricks: 2 })).toBe(false);
    expect(isPlump({ bid: 0, tricks: 0 })).toBe(false);
  });

  it('treats an unfinished entry as not-yet-a-plump', () => {
    expect(isPlump({ bid: 2, tricks: null })).toBe(false);
    expect(isPlump({ bid: null, tricks: null })).toBe(false);
  });
});

describe('scoreOf', () => {
  it('returns null until both halves of the entry exist', () => {
    expect(scoreOf({ bid: 3, tricks: null }, plumpVariant)).toBeNull();
    expect(scoreOf({ bid: null, tricks: 3 }, plumpVariant)).toBeNull();
    expect(scoreOf(undefined, plumpVariant)).toBeNull();
    expect(scoreOf({ bid: 3, tricks: 3 }, plumpVariant)).toBe(13);
  });

  it('scores a made zero bid rather than treating 0 as missing', () => {
    expect(scoreOf({ bid: 0, tricks: 0 }, plumpVariant)).toBe(10);
  });
});

function gameWith(entries: [number, number][][], variant?: Partial<Variant>): Game {
  const game = createGame({ names: ['Anna', 'Björn'], variant });
  entries.forEach((round, roundIndex) => {
    round.forEach(([bid, tricks], playerIndex) => {
      const playerId = game.players[playerIndex]!.id;
      game.rounds[roundIndex]!.entries[playerId] = { bid, tricks };
    });
  });
  return game;
}

describe('totals and plumps', () => {
  it('sums only completed entries', () => {
    const game = gameWith([
      [
        [2, 2],
        [3, 1],
      ],
      [
        [1, 1],
        [0, 0],
      ],
    ]);
    const [anna, bjorn] = game.players;
    expect(totalFor(game, anna!.id)).toBe(12 + 11);
    expect(totalFor(game, bjorn!.id)).toBe(0 + 10);
  });

  it('honours a through-round cutoff for the running total', () => {
    const game = gameWith([
      [
        [2, 2],
        [3, 3],
      ],
      [
        [1, 1],
        [1, 1],
      ],
    ]);
    expect(totalFor(game, game.players[0]!.id, 0)).toBe(12);
    expect(totalFor(game, game.players[0]!.id, 1)).toBe(23);
  });

  it('counts plumps independently of the scoring rule', () => {
    const game = gameWith(
      [
        [
          [2, 1],
          [3, 3],
        ],
        [
          [1, 0],
          [0, 0],
        ],
      ],
      { missScoring: 'minus' },
    );
    expect(plumpsFor(game, game.players[0]!.id)).toBe(2);
    expect(plumpsFor(game, game.players[1]!.id)).toBe(0);
    expect(totalFor(game, game.players[0]!.id)).toBe(-6);
  });
});

describe('standings', () => {
  it('ranks by points, then by fewest plumps', () => {
    const game = gameWith([
      [
        [2, 2],
        [2, 2],
      ],
      [
        [1, 0],
        [1, 1],
      ],
    ]);
    const table = standings(game);
    expect(table[0]!.name).toBe('Björn');
    expect(table[0]!.rank).toBe(1);
    expect(table[1]!.name).toBe('Anna');
    expect(table[1]!.plumps).toBe(1);
  });

  it('shares a rank when points and plumps are identical', () => {
    const game = gameWith([
      [
        [2, 2],
        [2, 2],
      ],
    ]);
    const table = standings(game);
    expect(table[0]!.rank).toBe(1);
    expect(table[1]!.rank).toBe(1);
  });
});

describe('sumOf', () => {
  it('adds up what has been entered so far, ignoring blanks', () => {
    const game = createGame({ names: ['A', 'B', 'C'] });
    const round = game.rounds[0]!;
    const [a, b] = game.players;
    round.entries[a!.id] = { bid: 3, tricks: null };
    round.entries[b!.id] = { bid: 2, tricks: null };
    expect(sumOf(round, 'bid')).toBe(5);
    expect(sumOf(round, 'tricks')).toBe(0);
  });
});

describe('editing a past round recalculates everything downstream', () => {
  it('changes the total when an earlier entry is corrected', () => {
    let game = gameWith([
      [
        [2, 2],
        [2, 1],
      ],
      [
        [1, 1],
        [1, 1],
      ],
    ]);
    const anna = game.players[0]!;
    expect(totalFor(game, anna.id)).toBe(12 + 11);

    game = gameReducer(game, { type: 'setTricks', round: 0, playerId: anna.id, value: 1 });
    expect(totalFor(game, anna.id)).toBe(0 + 11);
    expect(plumpsFor(game, anna.id)).toBe(1);
  });
});
