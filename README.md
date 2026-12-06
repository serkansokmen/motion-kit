# motion-kit

Code-driven explainer animations. Each frame is a pure function of time, so preview and export match frame for frame.

![The explainer example scene](media/explainer.gif)

```
motion.js          engine: nodes, tweens, easing, charts (no deps)
index.html         player: scrub, play, frame-step; ?scene=<name>
scenes/*.js        one file per animation, default-exports a Scene
serve.mjs          static server
export.mjs         headless Chrome → PNG frames → ffmpeg → MP4
```

## Run

```bash
pnpm install
pnpm dev                                  # http://127.0.0.1:5173/?scene=explainer
pnpm export explainer                     # out/explainer.mp4
pnpm export explainer --still 6.5         # out/explainer-6.5s.png
pnpm export explainer --scale 0.5 --from 4 --to 8 --out out/draft.mp4
```

Player keys: `Space` play/pause · `←/→` ±1 frame · `Shift+←/→` ±1 s · `Home`/`End`. The frame is kept in the URL hash, so reloading after an edit lands on the same frame.

Export flags: `--workers 4` (parallel pages), `--crf 16`, `--scale`, `--from/--to` (seconds). Uses the installed Chrome; set `CHROME_PATH` to use a different one. Needs `ffmpeg` on your `PATH`.

## Examples

| Scene | What it shows |
| --- | --- |
| [`explainer`](scenes/explainer.js) | 12 s, three numbered sections: masked headlines, a scrubbing timeline, bar and line charts, a pipeline diagram. |
| [`type`](scenes/type.js) | 6 s kinetic type: staggered masked words, a tile grid with colour tweens, a count-up. |
| [`loop`](scenes/loop.js) | 6 s seamless loop: everything driven by the loop phase with whole-number turns, so the last frame runs into the first. |

<img src="media/loop.gif" alt="The loop example scene" width="360">

## API

```js
import { Scene, ease, barChart, lineChart, stagger, rng } from '../motion.js';
const s = new Scene({ width: 1920, height: 1080, fps: 60, duration: 10, background: '#090909',
                      fonts: ['600 120px "Fraunces"'] });          // awaited before rendering

const g = s.group({ x: 960, y: 540, clip: [x, y, w, h] });         // groups nest; clip = mask
g.text({ text, font, size, weight, color, align, tracking, reveal, uppercase, value, format });
g.rect({ w, h, ax, ay, fill, stroke, lineWidth, radius });         // ax/ay = pivot
g.circle({ r, start, end, fill, stroke });                         // tween end 0→1 = ring draw
g.line({ points: [[x, y], ...], draw, drawStart, arrow, dash });   // tween draw 0→1 = draw on
g.image({ src, w, h });

node.to(at, dur, { x: 100, color: '#78f2d4' }, ease.outCubic)      // numbers, colors, point arrays
    .from(at, dur, { opacity: 0, y: 40 })                          // call before other tweens on same keys
    .set(at, { text: 'next' })
    .fadeIn(at, dur, dy).fadeOut(at, dur)
    .drive('x', (t, x) => x + Math.sin(t) * 20);                   // per-frame function of t
```

Common props on every node: `x y rotation scale scaleX scaleY opacity clip`. Use `rng(seed)`, never `Math.random`, so renders stay deterministic.

## License

[MIT](LICENSE)
