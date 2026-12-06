// Example seamless loop: 6 s, square. Everything is driven by the loop phase p = t / DUR, and every
// angle turns a whole number of times per loop, so the last frame runs straight back into the first.
import { Scene, rng } from '../motion.js';

const INK = '#090909', PAPER = '#ededed', DIM = '#ededed44', TEAL = '#78f2d4';
const MONO = 'JetBrains Mono';
const S = 1080, C = S / 2, DUR = 6, FPS = 60, TAU = Math.PI * 2;

const s = new Scene({ width: S, height: S, fps: FPS, duration: DUR, background: INK, fonts: [`500 14px "${MONO}"`] });
const phase = (t) => t / DUR;

const poly = (n, r, rot = 0) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = rot + (i / n) * TAU;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });

const centre = s.group({ x: C, y: C });

// Nested hexagons, each turning a whole number of times per loop, alternating direction.
[400, 320, 240, 160].forEach((r, i) => {
  const turns = (i % 2 ? -1 : 1) * (i + 1);
  centre.line({ points: poly(6, r), stroke: i === 3 ? TEAL : PAPER, lineWidth: i === 3 ? 2 : 1, join: 'miter' })
    .drive('rotation', (t) => (360 / 6) * turns * phase(t)); // a hexagon repeats every 60°
});

// A ring segment chasing itself around the outer edge; its length breathes once per loop.
centre.circle({ r: 460, stroke: TEAL, lineWidth: 3, cap: 'round' })
  .drive('start', (t) => phase(t))
  .drive('end', (t) => phase(t) + 0.18 + 0.12 * Math.sin(TAU * phase(t)));

// Twelve satellites on seeded orbits: integer speeds keep them in step with the loop.
const rand = rng(11);
for (let i = 0; i < 12; i++) {
  const r = 180 + rand() * 260, speed = 1 + Math.floor(rand() * 3), off = rand() * TAU, size = 3 + rand() * 4;
  const at = (t) => off + TAU * speed * phase(t);
  centre.circle({ r: size, fill: i % 4 ? PAPER : TEAL })
    .drive('x', (t) => Math.cos(at(t)) * r)
    .drive('y', (t) => Math.sin(at(t)) * r);
}

// HUD: frame counter wraps with the loop.
const mono = (p) => ({ font: MONO, size: 14, weight: 500, tracking: 2, color: DIM, ...p });
s.line({ points: [[60, 60], [S - 60, 60]], stroke: DIM });
s.text(mono({ text: 'MOTION / SEAMLESS LOOP', x: 60, y: 44 }));
s.text(mono({ x: S - 60, y: 44, align: 'right', color: TEAL }))
  .drive('text', (t) => `F ${String(Math.round(t * FPS)).padStart(3, '0')} / ${DUR * FPS}`);

export default s;
