import { useEffect, useRef } from 'preact/hooks';
import { Stepper } from './Stepper';
import { scoreOf } from '../game/score';
import type { Action } from '../game/reducer';
import type { Game, PlayerId } from '../game/types';

type Props = {
  game: Game;
  roundIndex: number;
  playerId: PlayerId;
  dispatch: (action: Action) => void;
  onClose: () => void;
};

/** Edit any cell, past or present. Totals recalculate from the entry, so this
 *  is all the undo the app needs. */
export function CellEditor({ game, roundIndex, playerId, dispatch, onClose }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const round = game.rounds[roundIndex]!;
  const player = game.players.find((candidate) => candidate.id === playerId)!;
  const entry = round.entries[playerId] ?? { bid: null, tricks: null };
  const points = scoreOf(entry, game.variant);
  const plumped = entry.bid !== null && entry.tricks !== null && entry.bid !== entry.tricks;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      class="modal"
      role="dialog"
      aria-modal="true"
      aria-label={`Redigera ${player.name}, runda ${roundIndex + 1}`}
      onClick={(event) => {
        if (!panel.current?.contains(event.target as Node)) onClose();
      }}
    >
      <div class="modal__panel" ref={panel}>
        <div class="modal__head">
          <h2>{player.name}</h2>
          <span class="hint">
            Runda {roundIndex + 1} · {round.cardCount} kort
          </span>
        </div>

        <div class="field">
          <span class="field__label">
            Bud<span>Vad spelaren sa</span>
          </span>
          <Stepper
            value={entry.bid}
            max={round.cardCount}
            label={`Bud för ${player.name}`}
            onChange={(value) => dispatch({ type: 'setBid', round: roundIndex, playerId, value })}
          />
        </div>

        <div class="field">
          <span class="field__label">
            Stick<span>Vad spelaren tog</span>
          </span>
          <Stepper
            value={entry.tricks}
            max={round.cardCount}
            label={`Stick för ${player.name}`}
            onChange={(value) => dispatch({ type: 'setTricks', round: roundIndex, playerId, value })}
          />
        </div>

        <p class={plumped ? 'modal__result modal__result--plump' : 'modal__result'}>
          {points === null ? 'Ofullständig runda' : plumped ? `Plump · ${points} p` : `${points} poäng`}
        </p>

        <div class="row">
          <button
            type="button"
            class="btn btn--danger"
            onClick={() => {
              dispatch({ type: 'setBid', round: roundIndex, playerId, value: null });
              dispatch({ type: 'setTricks', round: roundIndex, playerId, value: null });
            }}
          >
            Rensa
          </button>
          <button type="button" class="btn btn--primary btn--block" onClick={onClose}>
            Klar
          </button>
        </div>
      </div>
    </div>
  );
}
