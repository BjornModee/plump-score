import { useState } from 'preact/hooks';
import { CellEditor } from './CellEditor';
import { isPlump, plumpsFor, scoreOf, totals } from '../game/score';
import type { Action } from '../game/reducer';
import type { Game, PlayerId } from '../game/types';

type Props = {
  game: Game;
  dispatch: (action: Action) => void;
};

/** The classic paper sheet: rounds down, players across, plumps struck through. */
export function ScoreSheet({ game, dispatch }: Props) {
  const [editing, setEditing] = useState<{ round: number; playerId: PlayerId } | null>(null);
  const sums = totals(game);
  const live = game.phase !== 'finished' ? game.currentRound : -1;

  return (
    <div class="sheet">
      <div class="sheet__scroll">
        <table>
          <thead>
            <tr>
              <th class="col-round" scope="col">
                <span class="visually-hidden">Runda</span>
                Kort
              </th>
              {game.players.map((player) => (
                <th scope="col" key={player.id} title={player.name}>
                  {player.name}
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {game.rounds.map((round, roundIndex) => (
              <tr key={roundIndex} class={roundIndex === live ? 'is-current' : undefined}>
                <th class="col-round" scope="row">
                  {round.cardCount}
                </th>
                {game.players.map((player) => {
                  const entry = round.entries[player.id] ?? { bid: null, tricks: null };
                  const points = scoreOf(entry, game.variant);
                  const plump = isPlump(entry);
                  return (
                    <td key={player.id}>
                      <button
                        type="button"
                        class={plump ? 'cell cell--plump' : 'cell'}
                        onClick={() => setEditing({ round: roundIndex, playerId: player.id })}
                        aria-label={`Runda ${roundIndex + 1}, ${player.name}: ${
                          points === null ? 'ej ifylld' : `bud ${entry.bid}, ${entry.tricks} stick, ${points} poäng`
                        }`}
                      >
                        <span class="cell__bid">{entry.bid === null ? '' : `bud ${entry.bid}`}</span>
                        <span class={points === null ? 'cell__score cell__score--empty' : 'cell__score'}>
                          {points === null ? '·' : points}
                        </span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>

          <tfoot>
            <tr>
              <td class="col-round">Totalt</td>
              {game.players.map((player) => {
                const plumps = plumpsFor(game, player.id);
                return (
                  <td key={player.id}>
                    <span class="num">{sums[player.id]}</span>
                    {plumps > 0 && (
                      <span class="plump-tally">
                        {plumps} plump{plumps === 1 ? '' : 'ar'}
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          </tfoot>
        </table>
      </div>

      <p class="sheet__legend">Tryck på en ruta för att rätta bud eller stick.</p>

      {editing && (
        <CellEditor
          game={game}
          roundIndex={editing.round}
          playerId={editing.playerId}
          dispatch={dispatch}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
