import { useState } from 'preact/hooks';
import { Stepper } from './Stepper';
import { forcedFill, tricksAfter } from '../game/fill';
import { allSet, sumOf } from '../game/score';
import type { Action } from '../game/reducer';
import type { Game, PlayerId } from '../game/types';

type Props = {
  game: Game;
  dispatch: (action: Action) => void;
};

export function ResultPhase({ game, dispatch }: Props) {
  const index = game.currentRound;
  const round = game.rounds[index]!;
  // Players tapped as "plumpade" — a claim about the outcome, not yet a number.
  const [missed, setMissed] = useState<Set<PlayerId>>(new Set());

  const trickSum = sumOf(round, 'tricks');
  const ready = allSet(round, game.players, 'tricks');
  const balanced = trickSum === round.cardCount;

  /**
   * Write one player's tricks, then fill in the last blank when the round's
   * total leaves only one possible value for it.
   */
  const setTricks = (playerId: PlayerId, value: number) => {
    dispatch({ type: 'setTricks', round: index, playerId, value });
    fillLastBlank(playerId, value);
  };

  const fillLastBlank = (playerId: PlayerId, value: number | null) => {
    const projected = tricksAfter(round, game.players, playerId, value);
    const forced = forcedFill(projected, game.players, round.cardCount);
    if (!forced) return;

    dispatch({ type: 'setTricks', round: index, playerId: forced.playerId, value: forced.value });
    unmark(forced.playerId);
  };

  const unmark = (playerId: PlayerId) =>
    setMissed((current) => {
      if (!current.has(playerId)) return current;
      const next = new Set(current);
      next.delete(playerId);
      return next;
    });

  const markMade = (playerId: PlayerId, bid: number) => {
    unmark(playerId);
    setTricks(playerId, bid);
  };

  /**
   * "Plumpade" leaves the number blank on purpose. If everyone else is already
   * accounted for, the remainder is forced and gets filled in.
   */
  const markMissed = (playerId: PlayerId) => {
    const entry = round.entries[playerId] ?? { bid: null, tricks: null };
    const bid = entry.bid ?? 0;
    if (entry.tricks !== null && entry.tricks !== bid) return; // already a plump

    setMissed((current) => new Set(current).add(playerId));
    // Never leave a number on screen that contradicts the tap.
    if (entry.tricks !== null) dispatch({ type: 'setTricks', round: index, playerId, value: null });

    // If everyone else is accounted for, the remainder is forced — and the
    // table's arithmetic wins, even if it turns out they made the bid.
    fillLastBlank(playerId, null);
  };

  return (
    <>
      <div class="round-head">
        <div class="round-head__meta">
          <strong>Runda {index + 1} av {game.rounds.length}</strong>
          <span>Hur många stick tog var och en?</span>
        </div>
        <div class="round-head__cards" aria-label={`${round.cardCount} kort`}>
          <b>{round.cardCount}</b>
          <span>kort</span>
        </div>
      </div>

      <div class="players">
        {game.players.map((player) => {
          const entry = round.entries[player.id] ?? { bid: null, tricks: null };
          const bid = entry.bid ?? 0;
          const tricks = entry.tricks;
          const made = tricks !== null && tricks === bid;
          const plumped = (tricks !== null && tricks !== bid) || missed.has(player.id);

          return (
            <div
              class={`prow${made ? ' prow--done' : ''}${plumped ? ' prow--plump' : ''}`}
              key={player.id}
            >
              <div class="prow__id">
                <span class="prow__name">{player.name}</span>
                <span class="prow__sub prow__bid">
                  Bud <b>{entry.bid ?? '–'}</b>
                </span>
              </div>

              <div class="verdict">
                <button
                  type="button"
                  aria-pressed={made}
                  aria-label={`${player.name} klarade budet`}
                  onClick={() => markMade(player.id, bid)}
                >
                  ✓
                </button>
                <button
                  type="button"
                  class="verdict--miss"
                  aria-pressed={plumped}
                  aria-label={`${player.name} plumpade`}
                  onClick={() => markMissed(player.id)}
                >
                  ✗
                </button>
              </div>

              <Stepper
                value={tricks}
                max={round.cardCount}
                label={`Stick för ${player.name}`}
                onChange={(value) => {
                  unmark(player.id);
                  setTricks(player.id, value);
                }}
              />
            </div>
          );
        })}
      </div>

      <div class="actions">
        <div class="actions__inner">
          <div class={`tally${ready && !balanced ? ' tally--warn' : balanced ? ' tally--ok' : ''}`}>
            <span>
              Stick: <strong class="num">{trickSum}</strong> av <strong class="num">{round.cardCount}</strong>
            </span>
            {ready && !balanced && <span>⚠︎ Summan stämmer inte</span>}
          </div>
          <div class="row">
            <button type="button" class="btn" onClick={() => dispatch({ type: 'backToBidding' })}>
              ← Bud
            </button>
            <button
              type="button"
              class="btn btn--primary btn--block btn--lg"
              disabled={!ready}
              onClick={() => dispatch({ type: 'confirmRound' })}
            >
              {ready ? 'Klar med rundan' : 'Fyll i alla stick'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
