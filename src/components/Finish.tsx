import { useEffect, useRef, useState } from 'preact/hooks';
import { standings } from '../game/score';
import { burstConfetti } from '../lib/confetti';
import { exportSheetImage } from '../lib/exportImage';
import type { Game } from '../game/types';

type Props = {
  game: Game;
  onRematch: () => void;
};

export function Finish({ game, onRematch }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [exporting, setExporting] = useState(false);
  const table = standings(game);
  const winner = table[0]!;
  const sharedWin = table.filter((row) => row.rank === 1);
  const mostPlumps = table.reduce((worst, row) => (row.plumps > worst.plumps ? row : worst), table[0]!);

  useEffect(() => {
    if (!canvas.current) return;
    return burstConfetti(canvas.current);
  }, []);

  const save = async () => {
    setExporting(true);
    try {
      await exportSheetImage(game);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div class="finish">
      <canvas class="confetti" ref={canvas} aria-hidden="true" />

      <div class="trophy" aria-hidden="true">
        🏆
      </div>
      <h1 class="finish__winner">
        {sharedWin.length > 1 ? sharedWin.map((row) => row.name).join(' & ') : winner.name}
      </h1>
      <p class="hint">
        {sharedWin.length > 1 ? 'Delad seger' : 'Vinnare'} med <strong class="num">{winner.points}</strong> poäng
      </p>

      <div class="card standings">
        {table.map((row) => (
          <div class={row.rank === 1 ? 'standing standing--first' : 'standing'} key={row.playerId}>
            <span class="standing__rank">{row.rank}</span>
            <span class="standing__name">{row.name}</span>
            {row.plumps > 0 && (
              <span class="standing__plumps">
                ✗ {row.plumps}
              </span>
            )}
            <span class="standing__points">{row.points}</span>
          </div>
        ))}
      </div>

      {mostPlumps.plumps > 0 && (
        <p class="hint">
          Plumpligan: <strong>{mostPlumps.name}</strong> med {mostPlumps.plumps} plump
          {mostPlumps.plumps === 1 ? '' : 'ar'}
        </p>
      )}

      <div class="stack" style="margin-top:22px">
        <button type="button" class="btn btn--block" onClick={save} disabled={exporting}>
          {exporting ? 'Ritar …' : '🖼 Spara som bild'}
        </button>
        <button type="button" class="btn btn--primary btn--block btn--lg" onClick={onRematch}>
          Revansch
        </button>
        <a class="btn btn--ghost btn--block" href="/">
          Till startsidan
        </a>
      </div>
    </div>
  );
}
