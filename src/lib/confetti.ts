const COLORS = ['#17518c', '#5da8e8', '#b3261e', '#e0b050', '#f1f5fa'];

type Piece = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  spin: number;
  angle: number;
  color: string;
};

/** ~1 kB of celebration. Returns a cancel function; no-ops for reduced motion. */
export function burstConfetti(canvas: HTMLCanvasElement, durationMs = 2600): () => void {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return () => {};

  const context = canvas.getContext('2d');
  if (!context) return () => {};

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  context.scale(dpr, dpr);

  const pieces: Piece[] = Array.from({ length: 110 }, () => ({
    x: width / 2 + (Math.random() - 0.5) * width * 0.5,
    y: height * 0.28 + (Math.random() - 0.5) * 60,
    vx: (Math.random() - 0.5) * 9,
    vy: Math.random() * -11 - 3,
    size: 5 + Math.random() * 7,
    spin: (Math.random() - 0.5) * 0.35,
    angle: Math.random() * Math.PI,
    color: COLORS[Math.floor(Math.random() * COLORS.length)]!,
  }));

  let frame = 0;
  let previous = performance.now();

  const tick = (now: number) => {
    const delta = Math.min((now - previous) / 16.67, 3);
    previous = now;

    context.clearRect(0, 0, width, height);
    let visible = 0;

    for (const piece of pieces) {
      piece.vy += 0.32 * delta;
      piece.vx *= 0.995;
      piece.x += piece.vx * delta;
      piece.y += piece.vy * delta;
      piece.angle += piece.spin * delta;

      if (piece.y > height + 40) continue;
      visible++;

      context.save();
      context.translate(piece.x, piece.y);
      context.rotate(piece.angle);
      context.fillStyle = piece.color;
      context.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
      context.restore();
    }

    if (visible > 0) frame = requestAnimationFrame(tick);
    else context.clearRect(0, 0, width, height);
  };

  frame = requestAnimationFrame(tick);
  const stop = window.setTimeout(() => {
    cancelAnimationFrame(frame);
    context.clearRect(0, 0, width, height);
  }, durationMs);

  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(stop);
    context.clearRect(0, 0, width, height);
  };
}
