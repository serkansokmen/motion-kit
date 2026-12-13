// Escape: Labyrinth 0.4.6, the 16:9 cut for the web page: the vertical cut's footage as a 9:16 window on the right,
// the type on the left. Same timeline, same music (escape-046.js is the vertical one).
// Escape: Labyrinth 0.4.6. Footage is captured from the game (out/escape/*.mp4, all-intra).
// The type wears the game's colour split at rest, cyan up-left and red down-right in its own hues; the footage only
// during a cut, since the game keeps the split off the scene. Glitches come in short stepped bursts on cuts and on
// type coming and going, never as a constant jitter.
import { Scene, Node, ease, rng } from '../motion.js';

const W = 1920, H = 1080, FPS = 30;
// The footage window: the 9:16 capture at full height.
const FW = 608, FX = 1192;
const C = { ink: '#ededed', gray: '#8c8c8c', teal: '#78f2d4', sea: '#090909' };
// The game's split hues (index.html, --split-cyan / --split-red), at full strength: here they are channels, not tints.
const SPLIT = { cyan: '#3ce6ff', red: '#ff3048' };
const MONO = '"JetBrains Mono", ui-monospace, monospace';
const SERIF = '"Fraunces", Georgia, serif';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
// Stepped easing: motion in n hard steps, the way the game's own HUD knocks (steps(1)).
const steps = (n, e = ease.outCubic) => (p) => (p >= 1 ? 1 : Math.floor(e(p) * n) / n);

/**
 * Children drawn offscreen, then put down with the colour split (`split`, px) and the glitch (`glitch`, 0 to 1):
 * bands slid sideways, a few stretched wide, one row smeared tall. `stretchX`/`stretchY` scale the whole layer about
 * (`px`, `py`). The random choices hold for two frames at a time, so a burst reads as a few hard states, not noise.
 */
class GlitchLayer extends Node {
  constructor(p) {
    super(p, { glitch: 0, split: 0, seed: 1, stretchX: 1, stretchY: 1, px: W / 2, py: H / 2, bands: 14, smear: true });
    const mk = () => Object.assign(document.createElement('canvas'), { width: W, height: H });
    this.src = mk(); this.chan = mk(); this.comp = mk();
  }
  draw(ctx, t, alpha) {
    const s = this.state(t);
    const a = alpha * s.opacity;
    if (a <= 0 || s.stretchY <= 0.001) return;
    const sc = this.src.getContext('2d');
    sc.setTransform(1, 0, 0, 1, 0, 0);
    sc.clearRect(0, 0, W, H);
    for (const c of this.children) c.draw(sc, t, 1);

    // The split: each channel cut out and put back shifted, added together, so where the copies agree it is the picture.
    let out = this.src;
    const d = s.split;
    if (d >= 0.5) {
      const cc = this.chan.getContext('2d'), oc = this.comp.getContext('2d');
      oc.globalCompositeOperation = 'source-over';
      oc.clearRect(0, 0, W, H);
      oc.globalCompositeOperation = 'lighter';
      for (const [hue, dx] of [[SPLIT.red, d], [SPLIT.cyan, -d]]) {
        cc.globalCompositeOperation = 'copy';
        cc.drawImage(this.src, 0, 0);
        cc.globalCompositeOperation = 'multiply';
        cc.fillStyle = hue === SPLIT.red ? '#ff0000' : '#00ffff';
        cc.fillRect(0, 0, W, H);
        cc.globalCompositeOperation = 'destination-in';
        cc.drawImage(this.src, 0, 0);
        oc.drawImage(this.chan, dx, dx);
      }
      out = this.comp;
    }

    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(s.px, s.py);
    ctx.scale(s.stretchX, s.stretchY);
    ctx.translate(-s.px, -s.py);
    const g = s.glitch;
    if (g < 0.02) ctx.drawImage(out, 0, 0);
    else {
      const R = rng(s.seed * 7919 + Math.floor((t * FPS) / 2) * 131);
      // Bands of random height down the frame; most slide, a few stretch, some stay.
      let y = 0;
      while (y < H) {
        const h = Math.round((H / s.bands) * (0.3 + R() * 1.4));
        const r = R();
        if (r < g * 0.55) {
          const dx = Math.round((R() - 0.5) * 2 * g * 260);
          ctx.drawImage(out, 0, y, W, h, dx, y, W, h);
        } else if (r < g * 0.75) {
          const k = 1 + R() * 1.6 * g;
          const cx = R() * W;
          ctx.drawImage(out, 0, y, W, h, cx - cx * k, y, W * k, h);
        } else ctx.drawImage(out, 0, y, W, h, 0, y, W, h);
        y += h;
      }
      // One row of pixels pulled down into a tall smear.
      if (s.smear && R() < g) {
        const sy = Math.floor(R() * H);
        ctx.drawImage(out, 0, sy, W, 2, Math.round((R() - 0.5) * 60 * g), sy, W, Math.round(40 + R() * 260 * g));
      }
    }
    ctx.restore();
  }
}

/** A clip from the game: shown from `at` for `dur` seconds, starting `from` seconds into the file. */
function clip(layer, src, at, dur, from) {
  return layer.video({ src, x: FX, y: 0, w: FW, h: H, fps: FPS, opacity: 0 })
    .set(at, { opacity: 1 })
    .set(at + dur, { opacity: 0 })
    .drive('time', (t) => from + clamp(t - at, 0, dur));
}

/** A shade up from the bottom, so the type reads over the floor without a box. */
class Shade extends Node {
  constructor(p) { super(p, { h: 760 }); }
  paint(ctx, s) {
    const gr = ctx.createLinearGradient(0, H - s.h, 0, H);
    gr.addColorStop(0, 'rgba(9,9,9,0)');
    gr.addColorStop(0.55, 'rgba(9,9,9,0.82)');
    gr.addColorStop(1, 'rgba(9,9,9,0.94)');
    ctx.fillStyle = gr;
    ctx.fillRect(0, H - s.h, W, s.h);
  }
}

/**
 * A burst: glitch rising to full at `at` and stepping down to nothing over `dur`, one frame of warning before.
 * Bursts add up and stop at 1.
 */
const burst = (list) => (t) => {
  let g = 0;
  for (const [at, dur, k = 1] of list) {
    const u = t - at;
    if (u >= -1 / FPS && u < dur) g += k * (u < 0 ? 0.5 : Math.floor((1 - u / dur) * 4) / 4 + 0.15);
  }
  return clamp(g);
};

// ── timeline (s) ──────────────────────────────────────────────────────────────
// On the music's bar lines: the game's own soundtrack at 172 bpm, a bar 1.395 s (out/escape/music.wav, rendered from
// music.ts). Bar 0 rests under the title, cover rides the half-time, the full break comes in with the traits.
const BAR = (16 * 15) / 172;
const T = { cover: 1 * BAR, offer: 4 * BAR, traits: 4.5 * BAR, musk: 6.5 * BAR, health: 7.5 * BAR, end: 10 * BAR, out: 12 * BAR };
const CUTS = [T.cover, T.offer, T.traits, T.musk, T.health, T.end];

const s = new Scene({
  width: W, height: H, fps: FPS, duration: T.out, background: C.sea,
  fonts: [`600 150px "Fraunces"`, `500 28px "JetBrains Mono"`, `700 28px "JetBrains Mono"`],
});


// ── footage ───────────────────────────────────────────────────────────────────
const film = s.root.add(new GlitchLayer({ seed: 3, bands: 18 }));
clip(film, 'out/escape/cover.mp4', T.cover, T.offer - T.cover, 2.5);
clip(film, 'out/escape/offer.mp4', T.offer, T.traits - T.offer, 0.2);
clip(film, 'out/escape/traits.mp4', T.traits, T.musk - T.traits, 14.0);
clip(film, 'out/escape/musk.mp4', T.musk, T.health - T.musk, 3.4);
clip(film, 'out/escape/cover.mp4', T.health, T.end - T.health, 10.7);
film.drive('glitch', burst(CUTS.map((c) => [c, 0.2])));
// The split only in the frames around a cut.
film.drive('split', (t) => (CUTS.some((c) => t - c > -1 / FPS && t - c < 0.17) ? 12 : 0));
// Rules either side of the window while footage runs.
for (const x of [FX - 1, FX + FW])
  s.root.rect({ x, y: 0, w: 1, h: H, fill: '#2a2a2a', opacity: 0 }).set(T.cover, { opacity: 1 }).set(T.end, { opacity: 0 });

// ── type ──────────────────────────────────────────────────────────────────────
/** Type that wears the split at rest and kicks it on a burst. */
function typeLayer(seed, show, hide, py) {
  const bursts = [[show, 0.27], [hide - 0.1, 0.1]];
  const layer = s.root.add(new GlitchLayer({ seed, py, opacity: 0, bands: 10, smear: false }));
  layer.set(show, { opacity: 1 }).set(hide, { opacity: 0 });
  layer.drive('glitch', burst(bursts));
  layer.drive('split', (t) => 1.5 + 12 * burst(bursts)(t));
  // In: a hard horizontal stretch stepping down to size. Out: the vertical collapse of a tube switching off.
  layer.from(show, 0.17, { stretchX: 5 }, steps(4));
  layer.to(hide - 0.1, 0.1, { stretchY: 0.02, stretchX: 1.5 }, steps(3, ease.linear));
  return layer;
}

/** A numbered section: number and rule, a serif headline, one line of mono under it. */
function section(n, head, line, show, hide, seed) {
  const top = 430;
  const L = typeLayer(seed, show, hide, top + 60);
  const x = 128;
  L.text({ x, y: top, text: n, font: MONO, size: 30, weight: 700, color: C.teal, tracking: 2 })
    .from(show, 0.2, { x: x - 48 }, steps(3));
  L.rect({ x: x + 70, y: top - 10, w: FX - 2 * x + 30 - 70, h: 1, fill: C.gray });
  L.text({ x, y: top + 132, text: head, font: SERIF, size: 120, weight: 600, color: C.ink, tracking: 1, uppercase: true });
  L.text({ x, y: top + 200, text: line, font: MONO, size: 28, weight: 500, color: C.gray, tracking: 1.5, uppercase: true });
}

// Open.
{
  const L = typeLayer(11, 0, T.cover, 540);
  L.text({ x: W / 2, y: 400, text: 'Escape', font: MONO, size: 30, weight: 500, color: C.gray, tracking: 12, align: 'center', uppercase: true });
  L.text({ x: W / 2, y: 580, text: 'Labyrinth', font: SERIF, size: 190, weight: 600, color: C.ink, align: 'center', uppercase: true, tracking: 2 });
  L.text({ x: W / 2, y: 690, text: '0.4.6', font: MONO, size: 44, weight: 700, color: C.teal, align: 'center', tracking: 4 })
    .set(0, { opacity: 0 }).set(0.4, { opacity: 1 });
}

section('01', 'Hex cover', 'Tall stops shots. Low stops feet.', T.cover + 0.25, T.offer, 21);
section('02', 'Traits', "The enemies' three, from cocoons", T.traits + 0.15, T.health, 31);
section('03', 'Health reads', 'The number shifts teal to amber to red', T.health + 0.25, T.end, 41);

// End.
{
  const L = typeLayer(51, T.end + 0.12, T.out + 1, 540);
  L.text({ x: W / 2, y: 470, text: 'Labyrinth', font: SERIF, size: 150, weight: 600, color: C.ink, align: 'center', uppercase: true, tracking: 2 });
  L.text({ x: W / 2, y: 570, text: '0.4.6', font: MONO, size: 40, weight: 700, color: C.teal, align: 'center', tracking: 4 });
  L.rect({ x: W / 2 - 230, y: 650, w: 460, h: 1, fill: C.gray });
  L.text({ x: W / 2, y: 720, text: 'escape.serkansokmen.com', font: MONO, size: 30, weight: 500, color: C.ink, align: 'center', tracking: 1.5, uppercase: true });
  L.text({ x: W / 2, y: 770, text: 'Plays in the browser', font: MONO, size: 24, weight: 500, color: C.gray, align: 'center', tracking: 3, uppercase: true });
}

export default s;
