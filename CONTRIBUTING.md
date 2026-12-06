# Contributing

Small project, one maintainer. Bug reports and focused PRs are welcome; for anything bigger than a fix, open an issue first so we can agree on the shape.

## Setup

```bash
pnpm install
pnpm dev                      # http://127.0.0.1:5173/?scene=explainer
```

Exporting needs Chrome (or `CHROME_PATH`) and `ffmpeg` on your `PATH`.

## Rules that keep it working

- **Deterministic.** Every frame is a pure function of time. Use `rng(seed)`, never `Math.random`, `Date.now` or anything stateful between frames. A frame must render the same whether you scrub to it or play into it.
- **No dependencies in `motion.js`.** The engine stays one file with no imports. Tooling (`export.mjs`) may use dev dependencies; keep those to a minimum.
- **One scene per file.** `scenes/<name>.js` default-exports a `Scene`. New examples should show something the existing ones don't.
- **Small diffs.** One change per PR. No drive-by reformatting.

## Checking a change

There is no test suite yet. Before opening a PR:

1. Open each scene in the player and scrub through it: `?scene=explainer`, `?scene=type`, `?scene=loop`.
2. Export a still at a frame your change touches and compare it with `main`:

   ```bash
   pnpm export explainer --still 6.5
   ```

3. For engine changes, export a short clip at low scale to make sure the exporter still matches the player:

   ```bash
   pnpm export explainer --scale 0.5 --from 4 --to 6 --out out/check.mp4
   ```

Mention in the PR what you checked.

## Pull requests

- Branch from `main`; PRs are rebase-merged, so keep commits clean and meaningful (squash your fixups yourself).
- Don't merge `main` into your branch; rebase onto it instead.
- Before/after stills or a short GIF help a lot for anything visual.

By contributing, you agree your work is released under the [MIT License](LICENSE).
