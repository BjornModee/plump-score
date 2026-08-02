import { describe, expect, it } from 'vitest';
import { buildLadder, clampStart, dealerIndexFor, maxStartFor, MAX_PLAYERS, MIN_PLAYERS } from './ladder';

describe('maxStartFor', () => {
  it('starts at 10 whenever the deck allows it', () => {
    expect(maxStartFor(2)).toBe(10);
    expect(maxStartFor(3)).toBe(10);
    expect(maxStartFor(4)).toBe(10);
    expect(maxStartFor(5)).toBe(10);
  });

  it('drops the start so 6 and 7 players still get a full deal', () => {
    expect(maxStartFor(6)).toBe(8);
    expect(maxStartFor(7)).toBe(7);
  });

  it('never asks for more cards than the deck holds', () => {
    for (let players = MIN_PLAYERS; players <= MAX_PLAYERS; players++) {
      expect(maxStartFor(players) * players).toBeLessThanOrEqual(52);
    }
  });
});

describe('buildLadder', () => {
  it('counts down to a single card', () => {
    expect(buildLadder(4)).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
    expect(buildLadder(7)).toEqual([7, 6, 5, 4, 3, 2, 1]);
  });

  it('walks back up without repeating the one-card round', () => {
    expect(buildLadder(4, 'downUp', 3)).toEqual([3, 2, 1, 2, 3]);
    expect(buildLadder(6, 'downUp')).toEqual([8, 7, 6, 5, 4, 3, 2, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('respects a custom start', () => {
    expect(buildLadder(4, 'down', 5)).toEqual([5, 4, 3, 2, 1]);
    expect(buildLadder(4, 'down', 1)).toEqual([1]);
  });

  it('clamps a custom start that the deck cannot support', () => {
    expect(buildLadder(7, 'down', 10)).toEqual([7, 6, 5, 4, 3, 2, 1]);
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
