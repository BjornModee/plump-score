import { Stepper } from './Stepper';
import { forehandIndexFor } from '../game/ladder';
import { allSet, sumOf } from '../game/score';
import type { Action } from '../game/reducer';
import type { Game } from '../game/types';

type Props = {
  game: Game;
  dispatch: (action: Action) => void;
};

export function BidPhase({ game, dispatch }: Props) {
  const index = game.currentRound;
  const round = game.rounds[index]!;
  const bidSum = sumOf(round, 'bid');
  const ready = allSet(round, game.players, 'bid');
  const evenBids = game.variant.dealerRuleWarning && ready && bidSum === round.cardCount;
  const forehand = forehandIndexFor(round.dealerIndex, game.players.length);

  return (
    <>
      <div class="round-head">
        <div class="round-head__meta">
          <strong>Runda {index + 1} av {game.rounds.length}</strong>
          <span>{game.players[forehand]?.name} börjar bjuda</span>
        </div>
        <div class="round-head__cards" aria-label={`${round.cardCount} kort`}>
          <b>{round.cardCount}</b>
          <span>kort</span>
        </div>
      </div>

      <div class="players">
        {game.players.map((player, seat) => {
          const bid = round.entries[player.id]?.bid ?? null;
          return (
            <div class={bid === null ? 'prow' : 'prow prow--done'} key={player.id}>
              <div class="prow__id">
                <span class="prow__name">{player.name}</span>
                {(seat === round.dealerIndex || seat === forehand) && (
                  <span class="prow__sub">
                    {seat === round.dealerIndex && <span class="badge">Given</span>}
                    {seat === forehand && <span class="badge badge--forehand">Förhand</span>}
                  </span>
                )}
              </div>
              <Stepper
                value={bid}
                max={round.cardCount}
                label={`Bud för ${player.name}`}
                onChange={(value) => dispatch({ type: 'setBid', round: index, playerId: player.id, value })}
              />
            </div>
          );
        })}
      </div>

      <div class="actions">
        <div class="actions__inner">
          <div class={evenBids ? 'tally tally--warn' : 'tally'}>
            <span>
              Bud: <strong class="num">{bidSum}</strong> av <strong class="num">{round.cardCount}</strong> stick
            </span>
            {evenBids && <span>⚠︎ Buden går jämnt ut — givaren bör ändra</span>}
          </div>
          <button
            type="button"
            class="btn btn--primary btn--block btn--lg"
            disabled={!ready}
            onClick={() => dispatch({ type: 'startRound' })}
          >
            {ready ? 'Spela rundan' : 'Alla måste lägga bud'}
          </button>
        </div>
      </div>
    </>
  );
}
