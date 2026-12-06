// Example explainer: 12 s, three numbered sections. Ink-on-paper palette, one teal accent.
import { Scene, ease, barChart, lineChart, rng } from '../motion.js';

const INK = '#090909', PAPER = '#ededed', DIM = '#ededed66', TEAL = '#78f2d4';
const DISPLAY = 'Fraunces', MONO = 'JetBrains Mono';
const W = 1920, H = 1080, M = 120, DUR = 12;

const s = new Scene({
  width: W, height: H, fps: 60, duration: DUR, background: INK,
  fonts: [`600 150px "${DISPLAY}"`, `500 16px "${MONO}"`, `400 16px "${MONO}"`],
});

// Camera: slow push-in around the frame centre.
const cam = s.group({ x: W / 2, y: H / 2 }).to(0, DUR, { scale: 1.04 }, ease.inOutQuad);
const stage = cam.group({ x: -W / 2, y: -H / 2 }).fadeOut(DUR - 0.6, 0.6);

const mono = (p) => ({ font: MONO, size: 16, weight: 500, tracking: 2, color: DIM, ...p });

// Masked line of display type sliding up into view.
function headline(parent, text, x, y, size, at, color = PAPER) {
  parent.group({ clip: [x - 10, y - size, W, size * 1.25] })
    .text({ text, x, y, font: DISPLAY, size, weight: 600, color })
    .from(at, 0.9, { y: y + size * 1.2 }, ease.outQuart);
}

// ── chrome ────────────────────────────────────────────────────────────────────
stage.line({ points: [[M, 100], [W - M, 100]], stroke: PAPER, draw: 0 }).to(0.1, 1, { draw: 1 });
stage.line({ points: [[M, H - 100], [W - M, H - 100]], stroke: PAPER, draw: 0 }).to(0.2, 1, { draw: 1 });
stage.text(mono({ text: 'MOTION / CODE-DRIVEN EXPLAINERS', x: M, y: 76 })).fadeIn(0.4, 0.6, 8);
stage.text(mono({ text: '01 / 03', x: W - M, y: 76, align: 'right', color: TEAL }))
  .fadeIn(0.4, 0.6, 8).set(4, { text: '02 / 03' }).set(8, { text: '03 / 03' });
stage.text(mono({ x: M, y: H - 64 }))
  .drive('text', (t) => `T ${t.toFixed(2).padStart(5, '0')}S · F ${String(Math.round(t * 60)).padStart(3, '0')}`)
  .fadeIn(0.5, 0.6, 0);
stage.text(mono({ text: '1920×1080 · 60 FPS · H.264', x: W - M, y: H - 64, align: 'right' })).fadeIn(0.5, 0.6, 0);

// ── 01 · time is the only input (0–4 s) ───────────────────────────────────────
const s1 = stage.group().to(3.5, 0.5, { opacity: 0, y: -30 }, ease.inCubic);
headline(s1, 'TIME IS THE', M, 330, 150, 0.5);
headline(s1, 'ONLY INPUT.', M, 480, 150, 0.62, TEAL);
s1.text(mono({ text: 'frame = render(scene, t)', x: M, y: 580, size: 22, color: PAPER, tracking: 0, reveal: 0 }))
  .to(1.3, 0.7, { reveal: 1 }, ease.linear);

const RY = 760, RW = W - 2 * M;
s1.line({ points: [[M, RY], [W - M, RY]], stroke: DIM, draw: 0 }).to(1.4, 0.8, { draw: 1 }, ease.inOutCubic);
for (let i = 0; i <= DUR; i++) {
  const x = M + (i / DUR) * RW, at = 1.5 + i * 0.04;
  s1.line({ points: [[0, 0], [0, i % 2 ? 10 : 20]], x, y: RY, stroke: DIM }).fadeIn(at, 0.4, -6);
  if (i % 2 === 0) s1.text(mono({ text: `${i}S`, x, y: RY + 50, align: 'center', size: 14 })).fadeIn(at, 0.4, 6);
}
const head = s1.group({ y: RY, opacity: 0 }).drive('x', (t) => M + (t / DUR) * RW).to(1.9, 0.4, { opacity: 1 });
head.line({ points: [[0, -60], [0, 24]], stroke: TEAL, lineWidth: 2 });
head.rect({ x: 0, y: -60, w: 96, h: 28, ax: 0.5, ay: 1, fill: TEAL });
head.text(mono({ x: 0, y: -69, align: 'center', color: INK, size: 14, tracking: 1 }))
  .drive('text', (t) => `${t.toFixed(2)}S`);

// ── 02 · data drives motion (4–8 s) ───────────────────────────────────────────
const s2 = stage.group().to(7.5, 0.5, { opacity: 0, y: -30 }, ease.inCubic);
headline(s2, 'DATA DRIVES MOTION.', M, 260, 88, 4.1);

barChart(s2, {
  x: M, y: 380, w: 760, h: 420, at: 4.5,
  data: [
    { label: 'MON', value: 32 }, { label: 'TUE', value: 58 }, { label: 'WED', value: 41 },
    { label: 'THU', value: 77 }, { label: 'FRI', value: 64 }, { label: 'SAT', value: 96, color: TEAL },
  ],
});

const RX = 1080;
s2.text({ value: 0, format: (v) => String(Math.round(v)), x: RX, y: 540, font: DISPLAY, size: 220, weight: 600, color: PAPER })
  .fadeIn(4.6, 0.5, 20).to(4.6, 2.2, { value: 720 }, ease.outExpo);
s2.text(mono({ text: 'FRAMES · ZERO VIDEO MODELS', x: RX + 6, y: 600 })).fadeIn(4.9);

const rand = rng(7);
let v = 40;
const walk = Array.from({ length: 24 }, () => (v += (rand() - 0.42) * 18));
lineChart(s2, { x: RX + 6, y: 660, w: 714, h: 140, values: walk, at: 5.2, dur: 1.6 });

// ── 03 · scene → canvas → mp4 (8–12 s) ────────────────────────────────────────
const s3 = stage.group();
headline(s3, 'ONE PIPELINE, NO SURPRISES.', M, 260, 88, 8.1);

const BW = 440, BH = 260, BY = 420, gapX = (W - 2 * M - 3 * BW) / 2;
const steps = [
  ['01', 'SCENE', 'nodes + tweens'],
  ['02', 'CANVAS', 'pure f(t) → pixels'],
  ['03', 'MP4', 'ffmpeg · libx264'],
];
steps.forEach(([n, title, sub], i) => {
  const x = M + i * (BW + gapX), at = 8.5 + i * 0.45, last = i === steps.length - 1;
  const box = s3.group({ x, y: BY });
  if (last) box.rect({ w: BW, h: BH, fill: TEAL, scaleX: 0 }).to(10.4, 0.6, { scaleX: 1 }, ease.inOutQuart);
  box.line({ points: [[0, 0], [BW, 0], [BW, BH], [0, BH], [0, 0]], stroke: PAPER, draw: 0 })
    .to(at, 0.8, { draw: 1 }, ease.inOutCubic);
  const ink = (c) => (last ? { color: c } : {});
  box.text(mono({ text: n, x: 24, y: 40, color: TEAL })).fadeIn(at + 0.3, 0.5, 8)
    .to(10.5, 0.4, ink(INK));
  box.text({ text: title, x: BW / 2, y: BH / 2 + 24, align: 'center', font: DISPLAY, size: 64, weight: 600, color: PAPER })
    .fadeIn(at + 0.35, 0.6, 16).to(10.5, 0.4, ink(INK));
  box.text(mono({ text: sub, x: BW / 2, y: BH - 32, align: 'center', tracking: 0 }))
    .fadeIn(at + 0.45, 0.5, 8).to(10.5, 0.4, ink(INK));
  if (!last) {
    const ax = x + BW + 24, bx = x + BW + gapX - 24;
    s3.line({ points: [[ax, BY + BH / 2], [bx, BY + BH / 2]], stroke: TEAL, lineWidth: 2, arrow: 14, draw: 0 })
      .to(at + 0.6, 0.6, { draw: 1 }, ease.inOutCubic);
  }
});
s3.text(mono({ text: 'same input → same frames → same file', x: W / 2, y: 820, align: 'center', color: PAPER, tracking: 0, size: 20, reveal: 0 }))
  .to(10.6, 0.5, { reveal: 1 }, ease.linear);

export default s;
