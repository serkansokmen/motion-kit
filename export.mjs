// Render a scene to MP4 (or a single PNG still) with headless Chrome + ffmpeg.
//   node export.mjs <scene> [--out file.mp4] [--scale 1] [--workers 4] [--crf 16] [--from s] [--to s] [--still s]
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';
import { serve } from './serve.mjs';

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string' }, scale: { type: 'string', default: '1' }, workers: { type: 'string', default: '4' },
    crf: { type: 'string', default: '16' }, from: { type: 'string' }, to: { type: 'string' }, still: { type: 'string' },
  },
});
const name = positionals[0] ?? 'explainer';
const out = resolve(o.out ?? `out/${name}${o.still ? `-${o.still}s.png` : '.mp4'}`);
await mkdir(dirname(out), { recursive: true });

const server = await serve(0);
const url = `http://127.0.0.1:${server.address().port}/?scene=${name}&export&scale=${o.scale}`;
const browser = await chromium.launch({
  ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
  args: ['--force-color-profile=srgb', '--font-render-hinting=none'],
});

async function openPage() {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('page error:', e.message));
  page.on('console', (m) => m.type() === 'warning' && console.warn(m.text()));
  await page.goto(url);
  await page.waitForFunction(() => window.__motion?.ready || window.__motion?.error, null, { timeout: 30_000 });
  const err = await page.evaluate(() => window.__motion.error);
  if (err) throw new Error(err);
  return page;
}
const png = (dataUrl) => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');

try {
  const first = await openPage();
  const meta = await first.evaluate(() => ({ ...window.__motion }));
  const { fps, frames, width, height } = meta;

  if (o.still) {
    const i = Math.min(frames - 1, Math.round(Number(o.still) * fps));
    await writeFile(out, png(await first.evaluate((i) => window.__motion.frame(i), i)));
    console.log(`${out}  (${width}×${height}, frame ${i})`);
  } else {
    const f0 = Math.round(Number(o.from ?? 0) * fps);
    const f1 = Math.min(frames, Math.round(Number(o.to ?? frames / fps) * fps));
    const workers = Math.max(1, Number(o.workers));
    const pages = [first, ...(await Promise.all(Array.from({ length: workers - 1 }, openPage)))];

    const ff = spawn('ffmpeg', [
      '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'png', '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', o.crf, '-pix_fmt', 'yuv420p',
      '-vf', 'scale=out_color_matrix=bt709:out_range=tv',
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
      '-movflags', '+faststart', out,
    ], { stdio: ['pipe', 'inherit', 'inherit'] });
    const exited = once(ff, 'close');

    const started = performance.now();
    const done = new Map();
    let next = f0, write = f0;
    const flush = async () => {
      while (done.has(write)) {
        const buf = done.get(write);
        done.delete(write);
        write++;
        if (!ff.stdin.write(buf)) await once(ff.stdin, 'drain');
        if (write % fps === 0 || write === f1) process.stdout.write(`\r${write - f0}/${f1 - f0} frames`);
      }
    };
    await Promise.all(pages.map(async (page) => {
      while (next < f1) {
        const i = next++;
        done.set(i, png(await page.evaluate((i) => window.__motion.frame(i), i)));
        await flush();
      }
    }));
    ff.stdin.end();
    const [code] = await exited;
    if (code !== 0) throw new Error(`ffmpeg exited with ${code}`);
    const secs = ((performance.now() - started) / 1000).toFixed(1);
    console.log(`\n${out}  (${width}×${height} @ ${fps} fps, ${f1 - f0} frames, ${secs}s)`);
  }
} finally {
  await browser.close();
  server.close();
}
