import { useEffect, useState } from 'preact/hooks';
import { deleteGame, loadGames } from '../game/storage';
import { standings } from '../game/score';
import type { Game } from '../game/types';

const RELATIVE = new Intl.RelativeTimeFormat('sv', { numeric: 'auto' });

function whenever(timestamp: number): string {
  const minutes = Math.round((timestamp - Date.now()) / 60000);
  if (Math.abs(minutes) < 60) return RELATIVE.format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return RELATIVE.format(hours, 'hour');
  return new Date(timestamp).toLocaleDateString('sv-SE');
}

function describe(game: Game): string {
  if (game.phase === 'finished') {
    const winner = standings(game)[0];
    return winner ? `Klart · ${winner.name} vann med ${winner.points} p` : 'Klart';
  }
  return `Runda ${game.currentRound + 1} av ${game.rounds.length}`;
}

export function SavedGames() {
  const [games, setGames] = useState<Game[] | null>(null);

  useEffect(() => setGames(loadGames()), []);

  const remove = (game: Game) => {
    if (!confirm(`Ta bort spelet med ${game.players.map((p) => p.name).join(', ')}?`)) return;
    deleteGame(game.id);
    setGames(loadGames());
  };

  if (games === null) return null;

  if (games.length === 0) {
    return <p class="empty">Inga sparade spel än. Det första du startar hamnar här.</p>;
  }

  return (
    <div class="games">
      {games.map((game) => (
        <div class="games__item" key={game.id}>
          <a class="games__link" href={`/game?id=${game.id}`}>
            <span class="games__names">{game.players.map((player) => player.name).join(', ')}</span>
            <span class="games__meta">
              {describe(game)} · {whenever(game.updatedAt)}
            </span>
          </a>
          <button type="button" class="icon-btn" onClick={() => remove(game)} aria-label="Ta bort spelet">
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
