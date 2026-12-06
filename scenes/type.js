// Example kinetic type: 6 s. Masked headlines, staggered entrances, colour tweens and a count-up.
import { Scene, ease, stagger } from '../motion.js';

const INK = '#090909', PAPER = '#ededed', DIM = '#ededed66', TEAL = '#78f2d4';
const DISPLAY = 'Fraunces', MONO = 'JetBrains Mono';
const W = 1920, H = 1080, M = 120, DUR = 6;

const s = new Scene({
  width: W, height: H, fps: 60, duration: DUR, background: INK,
  fonts: [`600 160px "${DISPLAY}"`, `500 18px "${MONO}"`],
});
const mono = (p) => ({ font: MONO, size: 18, weight: 500, tracking: 3, color: DIM, ...p });
const stage = s.group().fadeOut(DUR - 0.5, 0.5);

// ── 0–3 s: three words slide up through masks, then leave the same way ───────
const words = [['MINIMAL.', PAPER], ['FAST.', PAPER], ['DETERMINISTIC.', TEAL]];
stagger(words, 0.2, 0.18, ([text, color], at, i) => {
  const y = 340 + i * 170;
  stage.group({ clip: [M - 10, y - 160, W, 200] })
    .text({ text, x: M, y, font: DISPLAY, size: 160, weight: 600, color })
    .from(at, 0.9, { y: y + 190 }, ease.outQuart)
    .to(2.8 + i * 0.08, 0.5, { y: y - 190 }, ease.inCubic);
});
stage.text(mono({ text: 'ONE FILE · NO DEPENDENCIES · CANVAS2D', x: M, y: 900, reveal: 0 }))
  .to(1.0, 0.8, { reveal: 1 }, ease.linear).fadeOut(2.9, 0.3);

// ── 3.2–6 s: an even grid of tiles pops in, then a teal wave runs across it ───
const COLS = 8, ROWS = 2, T = 150, GAP = 24;
const gx = (W - (COLS * T + (COLS - 1) * GAP)) / 2, gy = 300;
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    const at = 3.2 + (c + r) * 0.05;
    stage.rect({ x: gx + c * (T + GAP) + T / 2, y: gy + r * (T + GAP) + T / 2, w: T, h: T, ax: 0.5, ay: 0.5, fill: PAPER, scale: 0 })
      .to(at, 0.5, { scale: 1 }, ease.outBack)
      .to(4.1 + c * 0.06, 0.3, { fill: TEAL, rotation: 90, scale: 0.6 }, ease.inOutCubic) // shrink so turning tiles clear their neighbours
      .to(4.6 + c * 0.06, 0.3, { fill: PAPER, scale: 1 }, ease.inOutCubic);
  }
}
stage.text({ value: 0, format: (v) => String(Math.round(v)).padStart(3, '0'), x: W / 2, y: 800, align: 'center',
  font: DISPLAY, size: 140, weight: 600, color: PAPER })
  .fadeIn(3.4, 0.4, 20).to(3.4, 1.8, { value: 360 }, ease.outExpo);
stage.text(mono({ text: 'FRAMES · ONE PURE FUNCTION OF TIME', x: W / 2, y: 860, align: 'center' })).fadeIn(3.6, 0.5, 8);

export default s;
