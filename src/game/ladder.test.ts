import { describe, expect, it } from 'vitest';
import { DEFAULT_LADDER_MODE } from './types';
import {
  buildLadder,
  canDeal,
  cardsNeeded,
  clampStart,
  dealerIndexFor,
  defaultStartFor,
  forehandIndexFor,
  maxStartFor,
  MAX_PLAYERS,
  MIN_PLAYERS,
} from './ladder';

describe('maxStartFor — what the deck allows, not what is customary', () => {
  it('lets a small table start far above ten', () => {
    expect(maxStartFor(2)).toBe(26);
    expect(maxStartFor(3)).toBe(17);
    expect(maxStartFor(4)).toBe(13);
  });

  it('is the deck limit for the bigger tables too', () => {
    expect(maxStartFor(5)).toBe(10);
    expect(maxStartFor(6)).toBe(8);
    expect(maxStartFor(7)).toBe(7);
    expect(maxStartFor(20)).toBe(2);
  });

  it('leaves a single card each at the largest possible table', () => {
    expect(MAX_PLAYERS).toBe(52);
    expect(maxStartFor(52)).toBe(1);
    expect(canDeal(52, 1)).toBe(true);
    expect(canDeal(52, 2)).toBe(false);
  });

  it('never allows more cards than the deck holds', () => {
    for (let players = MIN_PLAYERS; players <= MAX_PLAYERS; players++) {
      expect(maxStartFor(players) * players).toBeLessThanOrEqual(52);
      expect((maxStartFor(players) + 1) * players).toBeGreaterThan(52);
    }
  });
});

describe('defaultStartFor', () => {
  it('offers the customary ten when the deck allows it', () => {
    expect(defaultStartFor(2)).toBe(10);
    expect(defaultStartFor(4)).toBe(10);
    expect(defaultStartFor(5)).toBe(10);
  });

  it('drops to the deck limit for 6 and 7 players', () => {
    expect(defaultStartFor(6)).toBe(8);
    expect(defaultStartFor(7)).toBe(7);
  });

  it('collapses to a single card once the table gets big', () => {
    expect(defaultStartFor(30)).toBe(1);
    expect(defaultStartFor(52)).toBe(1);
  });
});

describe('the largest possible table', () => {
  it('plays exactly one round of one card', () => {
    const ladder = buildLadder(52);
    expect(ladder).toEqual([1]);
  });

  it('cannot be stretched by asking for more cards or a longer ladder', () => {
    expect(buildLadder(52, 'down', 5)).toEqual([1]);
    expect(buildLadder(52, 'downUp')).toEqual([1]);
  });
});

describe('canDeal', () => {
  it('accepts a start the deck can cover', () => {
    expect(canDeal(2, 26)).toBe(true);
    expect(canDeal(4, 13)).toBe(true);
    expect(canDeal(7, 7)).toBe(true);
  });

  it('rejects a start that runs the deck out', () => {
    expect(canDeal(2, 27)).toBe(false);
    expect(canDeal(4, 14)).toBe(false);
    expect(canDeal(7, 8)).toBe(false);
  });

  it('rejects nonsense input', () => {
    expect(canDeal(4, 0)).toBe(false);
    expect(canDeal(4, -3)).toBe(false);
    expect(canDeal(4, 2.5)).toBe(false);
    expect(canDeal(4, Number.NaN)).toBe(false);
  });

  it('reports the arithmetic the setup screen shows', () => {
    expect(cardsNeeded(3, 12)).toBe(36);
    expect(cardsNeeded(5, 11)).toBe(55);
  });
});

describe('buildLadder', () => {
  it('counts down to a single card', () => {
    expect(buildLadder(4, 'down')).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
    expect(buildLadder(7, 'down')).toEqual([7, 6, 5, 4, 3, 2, 1]);
  });

  it('walks down and back up by default', () => {
    expect(DEFAULT_LADDER_MODE).toBe('downUp');
    expect(buildLadder(4)).toEqual(buildLadder(4, 'downUp'));
    expect(buildLadder(4)).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(buildLadder(4)).toHaveLength(19);
  });

  it('walks back up without repeating the one-card round', () => {
    expect(buildLadder(4, 'downUp', 3)).toEqual([3, 2, 1, 2, 3]);
    expect(buildLadder(6, 'downUp')).toEqual([8, 7, 6, 5, 4, 3, 2, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('respects a custom start', () => {
    expect(buildLadder(4, 'down', 5)).toEqual([5, 4, 3, 2, 1]);
    expect(buildLadder(4, 'down', 1)).toEqual([1]);
  });

  it('allows a start above ten when the table is small enough', () => {
    expect(buildLadder(2, 'down', 26)).toHaveLength(26);
    expect(buildLadder(2, 'down', 26)[0]).toBe(26);
    expect(buildLadder(3, 'down', 15)[0]).toBe(15);
  });

  it('clamps a custom start that the deck cannot support', () => {
    expect(buildLadder(7, 'down', 10)).toEqual([7, 6, 5, 4, 3, 2, 1]);
    expect(buildLadder(2, 'down', 40)[0]).toBe(26);
    expect(buildLadder(4, 'down', 0)).toEqual([1]);
  });

  it('produces a dealable round count for every table size', () => {
    for (let players = MIN_PLAYERS; players <= MAX_PLAYERS; players++) {
      for (const mode of ['down', 'downUp'] as const) {
        const ladder = buildLadder(players, mode);
        expect(ladder.length).toBeGreaterThan(0);
        expect(Math.max(...ladder) * players).toBeLessThanOrEqual(52);
        expect(Math.min(...ladder)).toBe(1);
      }
    }
  });
});

describe('clampStart', () => {
  it('keeps the start inside what the table can deal', () => {
    expect(clampStart(99, 6)).toBe(8);
    expect(clampStart(-4, 4)).toBe(1);
    expect(clampStart(6, 4)).toBe(6);
    expect(clampStart(20, 2)).toBe(20);
  });
});

describe('forehandIndexFor', () => {
  it('is the seat left of the dealer', () => {
    expect(forehandIndexFor(0, 4)).toBe(1);
    expect(forehandIndexFor(2, 4)).toBe(3);
  });

  it('wraps around the table', () => {
    expect(forehandIndexFor(3, 4)).toBe(0);
    expect(forehandIndexFor(1, 2)).toBe(0);
  });

  it('follows the dealer around over a full rotation', () => {
    const players = 5;
    for (let round = 0; round < players * 2; round++) {
      const dealer = dealerIndexFor(round, players);
      const forehand = forehandIndexFor(dealer, players);
      expect(forehand).not.toBe(dealer);
      expect((forehand - dealer + players) % players).toBe(1);
    }
  });
});

describe('dealerIndexFor', () => {
  it('rotates one seat per round and wraps', () => {
    expect([0, 1, 2, 3, 4].map((r) => dealerIndexFor(r, 3))).toEqual([0, 1, 2, 0, 1]);
  });

  it('gives every player the deal equally often over a full rotation', () => {
    const players = 5;
    const counts = new Array(players).fill(0);
    for (let round = 0; round < players * 3; round++) counts[dealerIndexFor(round, players)]++;
    expect(counts).toEqual([3, 3, 3, 3, 3]);
  });
});
