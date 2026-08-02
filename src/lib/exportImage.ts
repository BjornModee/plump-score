import { isPlump, plumpsFor, scoreOf, standings, totals } from '../game/score';
import type { Game } from '../game/types';

/** The export is always paper-coloured — it ends up in a group chat, not in the app. */
const PAPER = '#ffffff';
const INK = '#15202d';
const DIM = '#5a6b7e';
const LINE = '#d3dde9';
const BAND = '#e5ecf5';
const ACCENT = '#17518c';
const RED = '#b3261e';

const FONT = "600 15px ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const FONT_SMALL = "400 11px ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const FONT_TITLE = "700 30px ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const FONT_TOTAL = "750 18px ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

const PAD = 28;
const ROUND_COL = 58;
const ROW_H = 44;
const HEAD_H = 40;
const TOTAL_H = 56;

export type ExportResult = 'shared' | 'downloaded' | 'unsupported';

export function drawSheet(canvas: HTMLCanvasElement, game: Game): void {
  const context = canvas.getContext('2d');
  if (!context) return;

  const measure = document.createElement('canvas').getContext('2d')!;
  measure.font = FONT;
  const colWidth = Math.max(
    92,
    ...game.players.map((player) => Math.ceil(measure.measureText(player.name).width) + 26),
  );

  const width = PAD * 2 + ROUND_COL + colWidth * game.players.length;
  const titleH = 86;
  const footerH = 34;
  const height = PAD * 2 + titleH + HEAD_H + ROW_H * game.rounds.length + TOTAL_H + footerH;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  context.scale(dpr, dpr);

  context.fillStyle = PAPER;
  context.fillRect(0, 0, width, height);

  // Title block
  const table = standings(game);
  const winner = table[0];
  context.fillStyle = INK;
  context.font = FONT_TITLE;
  context.textBaseline = 'alphabetic';
  context.fillText('Plump', PAD, PAD + 30);

  context.font = FONT_SMALL;
  context.fillStyle = DIM;
  const date = new Date(game.createdAt).toLocaleDateString('sv-SE');
  const subtitle =
    game.phase === 'finished' && winner
      ? `${date} · Vinnare: ${winner.name}, ${winner.points} p`
      : `${date} · ${game.rounds.length} rundor`;
  context.fillText(subtitle, PAD, PAD + 52);

  const top = PAD + titleH;
  const left = PAD;

  // Header row
  context.fillStyle = BAND;
  context.fillRect(left, top, width - PAD * 2, HEAD_H);
  context.font = FONT;
  context.fillStyle = INK;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('Kort', left + ROUND_COL / 2, top + HEAD_H / 2);
  game.players.forEach((player, index) => {
    context.fillText(player.name, left + ROUND_COL + colWidth * index + colWidth / 2, top + HEAD_H / 2);
  });

  // Round rows
  game.rounds.forEach((round, roundIndex) => {
    const y = top + HEAD_H + ROW_H * roundIndex;

    context.strokeStyle = LINE;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(left, y + 0.5);
    context.lineTo(width - PAD, y + 0.5);
    context.stroke();

    context.font = FONT_SMALL;
    context.fillStyle = DIM;
    context.fillText(String(round.cardCount), left + ROUND_COL / 2, y + ROW_H / 2);

    game.players.forEach((player, playerIndex) => {
      const entry = round.entries[player.id] ?? { bid: null, tricks: null };
      const points = scoreOf(entry, game.variant);
      const cx = left + ROUND_COL + colWidth * playerIndex + colWidth / 2;

      if (entry.bid !== null) {
        context.font = FONT_SMALL;
        context.fillStyle = DIM;
        context.fillText(`bud ${entry.bid}`, cx, y + 14);
      }

      context.font = FONT;
      if (points === null) {
        context.fillStyle = LINE;
        context.fillText('·', cx, y + ROW_H / 2 + 8);
        return;
      }

      const plump = isPlump(entry);
      context.fillStyle = plump ? RED : INK;
      const label = String(points);
      const cy = y + ROW_H / 2 + 8;
      context.fillText(label, cx, cy);

      if (plump) {
        const half = context.measureText(label).width / 2 + 7;
        context.strokeStyle = RED;
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(cx - half, cy + 4);
        context.lineTo(cx + half, cy - 6);
        context.stroke();
      }
    });
  });

  // Totals
  const totalY = top + HEAD_H + ROW_H * game.rounds.length;
  const sums = totals(game);
  context.fillStyle = BAND;
  context.fillRect(left, totalY, width - PAD * 2, TOTAL_H);
  context.strokeStyle = DIM;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(left, totalY + 1);
  context.lineTo(width - PAD, totalY + 1);
  context.stroke();

  context.font = FONT_SMALL;
  context.fillStyle = DIM;
  context.fillText('Totalt', left + ROUND_COL / 2, totalY + TOTAL_H / 2);

  game.players.forEach((player, index) => {
    const cx = left + ROUND_COL + colWidth * index + colWidth / 2;
    const plumps = plumpsFor(game, player.id);
    context.font = FONT_TOTAL;
    context.fillStyle = player.id === winner?.playerId && game.phase === 'finished' ? ACCENT : INK;
    context.fillText(String(sums[player.id] ?? 0), cx, totalY + TOTAL_H / 2 - 2);
    if (plumps > 0) {
      context.font = FONT_SMALL;
      context.fillStyle = RED;
      context.fillText(`${plumps} plump${plumps === 1 ? '' : 'ar'}`, cx, totalY + TOTAL_H - 12);
    }
  });

  // Column separators
  context.strokeStyle = LINE;
  context.lineWidth = 1;
  for (let index = 0; index <= game.players.length; index++) {
    const x = left + ROUND_COL + colWidth * index;
    context.beginPath();
    context.moveTo(x + 0.5, top);
    context.lineTo(x + 0.5, totalY + TOTAL_H);
    context.stroke();
  }
  context.strokeRect(left + 0.5, top + 0.5, width - PAD * 2 - 1, HEAD_H + ROW_H * game.rounds.length + TOTAL_H - 1);

  context.font = FONT_SMALL;
  context.fillStyle = DIM;
  context.textAlign = 'center';
  context.fillText('Räknat med Plump', width / 2, height - PAD - 4);
}

/** Share the sheet as a PNG, falling back to a download when sharing is absent. */
export async function exportSheetImage(game: Game): Promise<ExportResult> {
  const canvas = document.createElement('canvas');
  drawSheet(canvas, game);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return 'unsupported';

  const stamp = new Date(game.createdAt).toISOString().slice(0, 10);
  const filename = `plump-${stamp}.png`;
  const file = new File([blob], filename, { type: 'image/png' });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Plump — protokoll' });
      return 'shared';
    } catch (error) {
      // User dismissed the share sheet, or the platform refused — fall through.
      if ((error as DOMException)?.name === 'AbortError') return 'shared';
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}
