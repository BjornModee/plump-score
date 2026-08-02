import { useCallback, useEffect, useReducer, useState } from 'preact/hooks';
import { BidPhase } from './BidPhase';
import { Finish } from './Finish';
import { ResultPhase } from './ResultPhase';
import { ScoreSheet } from './ScoreSheet';
import { Setup } from './Setup';
import { gameReducer, rematch } from '../game/reducer';
import { loadGame, saveGame } from '../game/storage';
import type { Action } from '../game/reducer';
import type { Game as GameState } from '../game/types';

type Tab = 'round' | 'sheet';

/** Null until the island has looked in storage; then either setup or a game. */
function rootReducer(state: GameState | null, action: Action): GameState | null {
  return state ? gameReducer(state, action) : state;
}

export function Game() {
  const [game, dispatch] = useReducer(rootReducer, null);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>('round');

  // Resume from ?id=… when there is one; otherwise start at setup.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('id');
    if (id) {
      const saved = loadGame(id);
      if (saved) dispatch({ type: 'replace', game: saved });
    }
    setReady(true);
  }, []);

  // Every mutation is written straight through — a locked phone loses nothing.
  useEffect(() => {
    if (game) saveGame(game);
  }, [game]);

  const start = useCallback((created: GameState) => {
    saveGame(created);
    window.history.replaceState({}, '', `/game?id=${created.id}`);
    dispatch({ type: 'replace', game: created });
  }, []);

  const playAgain = useCallback(() => {
    if (!game) return;
    const next = rematch(game);
    saveGame(next);
    window.history.replaceState({}, '', `/game?id=${next.id}`);
    dispatch({ type: 'replace', game: next });
    setTab('round');
  }, [game]);

  if (!ready) return <div class="page" aria-busy="true" />;
  if (!game) return <Setup onCreate={start} />;

  const round = game.rounds[game.currentRound]!;
  const finished = game.phase === 'finished';

  return (
    <div class="game">
      <div class="game__bar">
        <a class="game__back" href="/" aria-label="Till startsidan">
          ←
        </a>
        <div class="game__title">
          <strong>{finished ? 'Slutresultat' : `Runda ${game.currentRound + 1} av ${game.rounds.length}`}</strong>
          <span>
            {finished
              ? `${game.players.length} spelare · ${game.rounds.length} rundor`
              : `${round.cardCount} kort · ${game.phase === 'bidding' ? 'bud' : 'stick'}`}
          </span>
        </div>
        <div class="tabs" role="tablist" aria-label="Vy">
          <button type="button" role="tab" aria-selected={tab === 'round'} onClick={() => setTab('round')}>
            {finished ? 'Resultat' : 'Runda'}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'sheet'} onClick={() => setTab('sheet')}>
            Protokoll
          </button>
        </div>
      </div>

      <div class="game__body">
        {tab === 'sheet' ? (
          <ScoreSheet game={game} dispatch={dispatch} />
        ) : finished ? (
          <Finish game={game} onRematch={playAgain} />
        ) : game.phase === 'bidding' ? (
          <BidPhase game={game} dispatch={dispatch} />
        ) : (
          <ResultPhase game={game} dispatch={dispatch} key={game.currentRound} />
        )}
      </div>
    </div>
  );
}
