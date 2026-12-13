// motion.js: tiny deterministic timeline + Canvas2D renderer.
// Every frame is a pure function of time: render(ctx, t). No wall clock, no Math.random.

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// ── easing ────────────────────────────────────────────────────────────────────
export const ease = {
  linear: (t) => t,
  inQuad: (t) => t * t,
  outQuad: (t) => t * (2 - t),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
  inCubic: (t) => t ** 3,
  outCubic: (t) => 1 - (1 - t) ** 3,
  inOutCubic: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  outQuart: (t) => 1 - (1 - t) ** 4,
  inOutQuart: (t) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2),
  outExpo: (t) => (t === 1 ? 1 : 1 - 2 ** (-10 * t)),
  inOutExpo: (t) =>
    t === 0 ? 0 : t === 1 ? 1 : t < 0.5 ? 2 ** (20 * t - 10) / 2 : (2 - 2 ** (-20 * t + 10)) / 2,
  outBack: (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2,
  step: (t) => (t < 1 ? 0 : 1),
};

// ── interpolation ─────────────────────────────────────────────────────────────
const colorCache = new Map();
function parseColor(c) {
  if (typeof c !== 'string') return null;
  if (colorCache.has(c)) return colorCache.get(c);
  let out = null;
  if (c[0] === '#') {
    let h = c.slice(1);
    if (h.length === 3 || h.length === 4) h = [...h].map((x) => x + x).join('');
    if (h.length === 6) h += 'ff';
    if (h.length === 8) out = [0, 2, 4, 6].map((i) => parseInt(h.slice(i, i + 2), 16));
  } else {
    const m = c.match(/^rgba?\(([^)]+)\)$/);
    if (m) {
      const p = m[1].split(',').map(Number);
      out = [p[0], p[1], p[2], (p[3] ?? 1) * 255];
    }
  }
  colorCache.set(c, out);
  return out;
}

function lerp(a, b, p) {
  if (p === 1) return b;
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * p;
  if (Array.isArray(a) && Array.isArray(b) && a.length === b.length) return a.map((v, i) => lerp(v, b[i], p));
  const ca = parseColor(a), cb = parseColor(b);
  if (ca && cb) {
    const c = ca.map((v, i) => clamp(v + (cb[i] - v) * p, 0, 255));
    return `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${(c[3] / 255).toFixed(4)})`;
  }
  return a; // discrete values switch when the tween ends (use .set for instant switches)
}

// ── asset preloading ──────────────────────────────────────────────────────────
const pending = [];

// ── nodes ─────────────────────────────────────────────────────────────────────
const NODE = { x: 0, y: 0, rotation: 0, scale: 1, scaleX: 1, scaleY: 1, opacity: 1, clip: null };

export class Node {
  constructor(props = {}, defaults = {}) {
    this.base = { ...NODE, ...defaults, ...props };
    this.tweens = [];
    this.drivers = [];
    this.children = [];
    this._dirty = false;
  }

  // Tween props to values over [at, at+dur]. Starts from whatever the value is at `at`.
  to(at, dur, props, e = ease.inOutCubic) {
    this.tweens.push({ at, dur, props, ease: e, i: this.tweens.length });
    this._dirty = true;
    return this;
  }
  // Start at `props`, tween back to the current base values. Call before other tweens on the same keys.
  from(at, dur, props, e = ease.outCubic) {
    const target = {};
    for (const k in props) target[k] = this.base[k];
    Object.assign(this.base, props);
    return this.to(at, dur, target, e);
  }
  set(at, props) {
    return this.to(at, 0, props, ease.linear);
  }
  // Derive a prop from time every frame: drive('x', (t, x) => ...).
  drive(key, fn) {
    this.drivers.push([key, fn]);
    return this;
  }
  fadeIn(at, dur = 0.6, dy = 20) {
    return this.from(at, dur, { opacity: 0, y: this.base.y + dy }, ease.outCubic);
  }
  fadeOut(at, dur = 0.4) {
    return this.to(at, dur, { opacity: 0 }, ease.inCubic);
  }

  state(t) {
    if (this._dirty) {
      this.tweens.sort((a, b) => a.at - b.at || a.i - b.i);
      this._dirty = false;
    }
    const s = { ...this.base };
    for (const tw of this.tweens) {
      if (t < tw.at) break;
      const p = tw.dur > 0 ? clamp((t - tw.at) / tw.dur) : 1;
      const e = p === 1 ? 1 : tw.ease(p);
      for (const k in tw.props) s[k] = lerp(s[k], tw.props[k], e);
    }
    for (const [k, fn] of this.drivers) s[k] = fn(t, s[k]);
    return s;
  }

  draw(ctx, t, alpha) {
    const s = this.state(t);
    const a = alpha * s.opacity;
    if (a <= 0) return;
    ctx.save();
    ctx.translate(s.x, s.y);
    if (s.rotation) ctx.rotate((s.rotation * Math.PI) / 180);
    const sx = s.scale * s.scaleX, sy = s.scale * s.scaleY;
    if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
    if (s.clip) {
      ctx.beginPath();
      ctx.rect(...s.clip);
      ctx.clip();
    }
    ctx.globalAlpha = a;
    this.paint(ctx, s, t);
    for (const c of this.children) c.draw(ctx, t, a);
    ctx.restore();
  }
  paint() {}

  add(node) {
    this.children.push(node);
    return node;
  }
  group(p) { return this.add(new Node(p)); }
  text(p) { return this.add(new Text(p)); }
  rect(p) { return this.add(new Rect(p)); }
  circle(p) { return this.add(new Circle(p)); }
  line(p) { return this.add(new Line(p)); }
  image(p) { return this.add(new Img(p)); }
  video(p) { return this.add(new Video(p)); }
}

const fontStack = (f) => (f.includes(',') ? f : `"${f}", system-ui, sans-serif`);

export class Text extends Node {
  constructor(p) {
    super(p, {
      text: '', value: 0, format: null, size: 32, font: 'Hanken Grotesk', weight: 400, style: 'normal',
      color: '#ededed', align: 'left', baseline: 'alphabetic', tracking: 0, leading: 1.2, reveal: 1, uppercase: false,
    });
  }
  paint(ctx, s) {
    let str = String(s.format ? s.format(s.value) : s.text);
    if (s.uppercase) str = str.toUpperCase();
    if (s.reveal < 1) str = str.slice(0, Math.round(str.length * clamp(s.reveal)));
    ctx.font = `${s.style} ${s.weight} ${s.size}px ${fontStack(s.font)}`;
    ctx.letterSpacing = `${s.tracking}px`;
    ctx.textAlign = s.align;
    ctx.textBaseline = s.baseline;
    ctx.fillStyle = s.color;
    str.split('\n').forEach((ln, i) => ctx.fillText(ln, 0, i * s.size * s.leading));
  }
}

// Anchor (ax, ay) is the pivot for scale/rotation: ay: 1 grows a bar up from its baseline.
export class Rect extends Node {
  constructor(p) {
    super(p, { w: 100, h: 100, ax: 0, ay: 0, fill: null, stroke: null, lineWidth: 1, radius: 0 });
  }
  paint(ctx, s) {
    ctx.beginPath();
    const x0 = -s.w * s.ax, y0 = -s.h * s.ay;
    s.radius ? ctx.roundRect(x0, y0, s.w, s.h, s.radius) : ctx.rect(x0, y0, s.w, s.h);
    if (s.fill) { ctx.fillStyle = s.fill; ctx.fill(); }
    if (s.stroke && s.lineWidth) { ctx.strokeStyle = s.stroke; ctx.lineWidth = s.lineWidth; ctx.stroke(); }
  }
}

// start/end are fractions of a full turn, clockwise from 12 o'clock: tween `end` to draw a ring.
export class Circle extends Node {
  constructor(p) {
    super(p, { r: 50, fill: null, stroke: null, lineWidth: 1, start: 0, end: 1, cap: 'butt' });
  }
  paint(ctx, s) {
    if (s.end <= s.start) return;
    const T = Math.PI * 2, o = -Math.PI / 2;
    ctx.beginPath();
    ctx.arc(0, 0, s.r, o + s.start * T, o + s.end * T);
    if (s.fill) { ctx.fillStyle = s.fill; ctx.fill(); }
    if (s.stroke && s.lineWidth) {
      ctx.strokeStyle = s.stroke; ctx.lineWidth = s.lineWidth; ctx.lineCap = s.cap; ctx.stroke();
    }
  }
}

// Polyline with trim: tween `draw` 0→1 to draw it on, `drawStart` to erase from the tail.
export class Line extends Node {
  constructor(p) {
    super(p, {
      points: [], stroke: '#ededed', lineWidth: 1, draw: 1, drawStart: 0, cap: 'butt', join: 'miter',
      dash: null, arrow: 0,
    });
  }
  paint(ctx, s) {
    const pts = s.points;
    if (pts.length < 2) return;
    const lens = [];
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      lens.push(l);
      total += l;
    }
    const L0 = clamp(s.drawStart) * total, L1 = clamp(s.draw) * total;
    if (L1 <= L0 || total === 0) return;
    ctx.beginPath();
    let acc = 0, started = false, tip = null, dir = 0;
    for (let i = 0; i < lens.length; i++) {
      const l = lens[i], s0 = acc;
      acc += l;
      if (acc < L0 || l === 0) continue;
      if (s0 > L1) break;
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const u0 = clamp((L0 - s0) / l), u1 = clamp((L1 - s0) / l);
      if (!started) { ctx.moveTo(ax + (bx - ax) * u0, ay + (by - ay) * u0); started = true; }
      tip = [ax + (bx - ax) * u1, ay + (by - ay) * u1];
      ctx.lineTo(...tip);
      dir = Math.atan2(by - ay, bx - ax);
    }
    ctx.strokeStyle = s.stroke;
    ctx.lineWidth = s.lineWidth;
    ctx.lineCap = s.cap;
    ctx.lineJoin = s.join;
    if (s.dash) ctx.setLineDash(s.dash);
    ctx.stroke();
    if (s.arrow && tip) {
      ctx.setLineDash([]);
      ctx.beginPath();
      for (const d of [-1, 1]) {
        const a = dir + Math.PI + d * 0.5;
        ctx.moveTo(...tip);
        ctx.lineTo(tip[0] + Math.cos(a) * s.arrow, tip[1] + Math.sin(a) * s.arrow);
      }
      ctx.stroke();
    }
  }
}

export class Img extends Node {
  constructor(p) {
    super(p, { src: '', w: 100, h: 100, ax: 0, ay: 0 });
    this.img = new Image();
    pending.push(new Promise((res) => {
      this.img.onload = this.img.onerror = res;
      this.img.src = this.base.src;
    }));
  }
  paint(ctx, s) {
    if (this.img.complete && this.img.naturalWidth) ctx.drawImage(this.img, -s.w * s.ax, -s.h * s.ay, s.w, s.h);
  }
}

// A video clip, drawn at the clip time `time` (seconds), which you tween or drive like any prop, e.g.
// .drive('time', (t) => t - 3 + 12.5) plays from 12.5 s of the clip starting 3 s into the scene. The scene seeks every
// video to its frame before rendering (Scene.prepare), so export is frame-exact. Encode clips all-intra (-g 1) so a seek
// is one decode, and give `fps` to land on frame centres.
const videos = [];
export class Video extends Node {
  constructor(p) {
    super(p, { src: '', w: 100, h: 100, ax: 0, ay: 0, time: 0, fps: 30 });
    this.el = Object.assign(document.createElement('video'), { muted: true, playsInline: true, preload: 'auto', src: this.base.src });
    pending.push(new Promise((res) => {
      this.el.addEventListener('loadeddata', res, { once: true });
      this.el.addEventListener('error', res, { once: true });
    }));
    videos.push(this);
  }
  // Seek to the frame for scene time t; true if it had to move.
  async seek(t) {
    const s = this.state(t);
    const d = this.el.duration || 0;
    const f = Math.max(0, Math.floor(s.time * s.fps + 1e-6));
    const at = Math.min(Math.max(0, d - 0.5 / s.fps), (f + 0.5) / s.fps);
    if (this.shown === at) return false;
    this.shown = at;
    await new Promise((res) => {
      this.el.addEventListener('seeked', res, { once: true });
      this.el.currentTime = at;
    });
    return true;
  }
  paint(ctx, s) {
    if (this.el.readyState >= 2) ctx.drawImage(this.el, -s.w * s.ax, -s.h * s.ay, s.w, s.h);
  }
}

// ── scene ─────────────────────────────────────────────────────────────────────
export class Scene {
  constructor({ width = 1920, height = 1080, fps = 60, duration = 10, background = '#090909', fonts = [] } = {}) {
    Object.assign(this, { width, height, fps, duration, background, fonts });
    this.root = new Node();
  }
  get frames() {
    return Math.round(this.duration * this.fps);
  }
  group(p) { return this.root.group(p); }
  text(p) { return this.root.text(p); }
  rect(p) { return this.root.rect(p); }
  circle(p) { return this.root.circle(p); }
  line(p) { return this.root.line(p); }
  image(p) { return this.root.image(p); }
  video(p) { return this.root.video(p); }
  // Get every video to its frame for time t (the player and the exporter await this before render). True if any moved.
  async prepare(t) {
    const moved = await Promise.all(videos.map((v) => v.seek(t)));
    return moved.some(Boolean);
  }

  // Font specs are CSS font shorthands, e.g. '600 100px "Fraunces"'.
  async ready() {
    const missing = [];
    await Promise.all(this.fonts.map(async (f) => {
      const faces = await document.fonts.load(f).catch(() => []);
      if (!faces.length) missing.push(f);
    }));
    if (missing.length) console.warn('motion: fonts not loaded, using fallback:', missing);
    await Promise.all(pending);
  }
  render(ctx, t) {
    ctx.save();
    ctx.setTransform(ctx.canvas.width / this.width, 0, 0, ctx.canvas.height / this.height, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.background;
    ctx.fillRect(0, 0, this.width, this.height);
    this.root.draw(ctx, t, 1);
    ctx.restore();
  }
}

// ── helpers ───────────────────────────────────────────────────────────────────
export const stagger = (items, at, gap, fn) => items.forEach((it, i) => fn(it, at + i * gap, i));

// Seeded PRNG (mulberry32): same seed, same frames.
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Bars grow from the baseline, value labels count up and ride the bar tops.
export function barChart(parent, {
  x = 0, y = 0, w = 800, h = 400, data, max, gap = 0.35, color = '#ededed', at = 0, dur = 0.9, stagger: sg = 0.08,
  font = 'JetBrains Mono', labelSize = 16, labelColor = '#ededed88', format = (v) => Math.round(v),
}) {
  const g = parent.group({ x, y });
  const m = max ?? Math.max(...data.map((d) => d.value));
  const slot = w / data.length, bw = slot * (1 - gap);
  g.line({ points: [[0, h], [w, h]], stroke: labelColor, draw: 0 }).to(at, dur, { draw: 1 }, ease.inOutCubic);
  data.forEach((d, i) => {
    const t0 = at + i * sg, cx = i * slot + slot / 2, bh = (h * d.value) / m;
    g.rect({ x: cx - bw / 2, y: h, w: bw, h: bh, ay: 1, fill: d.color ?? color, scaleY: 0 })
      .to(t0, dur, { scaleY: 1 }, ease.outCubic);
    g.text({ text: d.label, x: cx, y: h + labelSize * 2, align: 'center', font, size: labelSize, color: labelColor })
      .fadeIn(t0, dur * 0.6, 10);
    g.text({ value: 0, format, x: cx, y: h - 12, align: 'center', font, size: labelSize, color: d.color ?? color, opacity: 0 })
      .to(t0, dur, { value: d.value, y: h - bh - 12, opacity: 1 }, ease.outCubic);
  });
  return g;
}

// Polyline drawn on left to right; values mapped into [0, w] × [h, 0].
export function lineChart(parent, {
  x = 0, y = 0, w = 800, h = 300, values, min, max, color = '#78f2d4', lineWidth = 2, at = 0, dur = 1.5,
  baseColor = '#ededed33', dot = 6,
}) {
  const g = parent.group({ x, y });
  const lo = min ?? Math.min(...values), hi = max ?? Math.max(...values);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - ((v - lo) / (hi - lo || 1)) * h]);
  g.line({ points: [[0, h], [w, h]], stroke: baseColor, draw: 0 }).to(at - 0.2, dur * 0.5, { draw: 1 });
  g.line({ points: pts, stroke: color, lineWidth, join: 'round', draw: 0 }).to(at, dur, { draw: 1 }, ease.inOutQuad);
  if (dot) {
    const end = pts.at(-1);
    g.circle({ x: end[0], y: end[1], r: dot, fill: color, scale: 0 }).to(at + dur, 0.4, { scale: 1 }, ease.outBack);
  }
  return g;
}
