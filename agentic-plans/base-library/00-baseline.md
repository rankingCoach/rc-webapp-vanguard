# 00. Baseline

Measured on 2026-12-14 on `release/5.0-radu` = `release/5.0` @ `2b683654`, macOS, Node 24.14.1, pnpm 11.5.1.
Everything below was run, not estimated. Raw data: [`baseline/`](baseline/).

These numbers are the "before". A later value is compared with the last recorded value, never with a memory of it.

## 1. Build

| Item | Value |
|---|---|
| `pnpm run build-lib` | passes, 171 s wall, 3.8 GB peak memory |
| Tracked files changed by the build | none |
| CSS module class tokens defined by two different modules | 2: `container_9N` (RichTextEditor and LocationCardSource), `hr_yd` (LocalVisibilityVsCompetitorsContent and WebReputationVsCompetitors) |
| JS files in `dist` | 3,507 (12,471,438 B) |
| of which asset modules (`*.svg.js`, `*.png.js`, `*.gif.js`, each a `data:` URI) | 1,007 |
| Declaration files | 1,597 (1,830,608 B) |
| `dist/vanguard.css` | 1,062,581 B, gzip 159,369 B (Apple `gzip -9 -n`); 159,342 B with Node zlib level 9, the method the tools use |
| `"use client"` directives in `dist` | 0 |

Stylesheet content: 8 `@layer` statements (token defaults only), 611 `!important`, 2,073 `.Mui*` selector tokens,
571 `[data-slot` selectors, 170 `:has(`, 1,989 selectors under `body[data-design-language`.

## 2. What an import costs

Tool: [`tools/treeshake-probe.mjs`](tools/treeshake-probe.mjs). It writes a consumer entry that imports the named
exports through the package's public specifiers (so `exports` applies), bundles it with esbuild (bundle, splitting,
minify; externals `react`, `react-dom`, `imask`, `react-imask`) and reports two sets: **eager**, the entry chunk and
what it reaches through static imports; **lazy**, chunks reachable from there only through `import()`. Gzip is level
9 per chunk. CSS is not counted.
Data: [`baseline/treeshake-2b683654.json`](baseline/treeshake-2b683654.json), re-recorded on 2026-12-15 from the
control archive (`fa47e492…5e771726`) in archive mode: 151 cases in integer bytes. The table above is the
repository-mode run of 2026-12-14; its 15 cases are equal in KB to the re-recorded ones.

| Import | Modules | Eager JS (KB) | Eager gzip (KB) | Lazy chunks | Lazy JS (KB) |
|---|---|---|---|---|---|
| `Text` | 65 | 170.4 | 63.4 | 0 | 0 |
| `Icon` | 71 | 151.3 | 33.1 | 1,021 | 5,087 |
| `Button` | 138 | 336.0 | 101.6 | 1,021 | 5,087 |
| `Input` | 241 | 543.8 | 163.5 | 1,021 | 5,087 |
| `CheckBox` | 190 | 454.5 | 131.6 | 1,021 | 5,087 |
| `Switch` | 70 | 174.0 | 64.8 | 0 | 0 |
| `Select` | 247 | 552.6 | 166.7 | 1,021 | 5,087 |
| `Tooltip` | 18 | 25.6 | 10.0 | 0 | 0 |
| `Modal` | 174 | 372.3 | 115.0 | 1,021 | 5,087 |
| `DataTable` | 10 | 5.2 | 2.0 | 0 | 0 |
| `DatePicker` | 252 | 549.0 | 163.4 | 1,021 | 5,087 |
| Button + Input + Select + CheckBox + Switch | 260 | 565.6 | 171.2 | 1,021 | 5,087 |
| `common/SurfaceCard` | 4 | 0.4 | 0.3 | 0 | 0 |
| root barrel, `{ Button }` | 148 | 341.5 | 103.6 | 1,022 | 5,087 |
| root barrel, everything | 1,281 | 3,199.0 | 931.2 | 1,025 | 5,632 |

Where the weight of the small components comes from (bytes in the bundled output):

| Import | Largest contributors |
|---|---|
| `Text` | HTML entity tables 46.1 KB, `react-spring` core + shared + web 34.1 KB, HTML tokenizer and parser 23.0 KB, React attribute name table 7.3 KB, sanitiser 6.2 KB. `Text.js` itself: 4.8 KB |
| `Button` | Asset map (`use-dynamic-import`) 106.1 KB, then everything `Text` brings |
| `Input` | The above, plus phone metadata 79.8 KB + 8.6 KB (reached through `helpers/validators/valid-input`) |
| `Tooltip` | Own behaviour layer only; largest module 4.1 KB |

Reading: tree shaking works. `Tooltip`, `DataTable` and `SurfaceCard` prove it. Three imports decide the cost of
almost every other component: `Text` (sanitiser, translation, word animation), `Icon` (the map of all 1,021 assets)
and the input validators (phone metadata).

## 3. Package

`npm pack --ignore-scripts` on the fresh `dist` (the `dist-wordpress` folder on disk is from an older build):

| Item | Value |
|---|---|
| Tarball | 5,966,636 B |
| Unpacked | 19,722,852 B, 6,172 files |
| `dist` | 5,119 files, 15,651,740 B |
| `dist-wordpress` | 657 files, 3,048,994 B |
| `scripts` | 52 files, 376,095 B |
| `docs` (generated) | 324 files, 335,444 B |
| `codemods` | 16 files, 235,746 B |

Install into an empty project (`npm install --ignore-scripts`, npm 11):

Units, corrected 2026-12-15: the "MB" in this table are `du -sk` kibibytes divided by 1,000 (disk use on this
file system), so 167.0 MB is 167,044 KiB on disk. As the sum of file sizes, which is what `package-footprint.mjs`
gates, the same install is 101,164,907 B (101.2 MB). The control archive packed by `pack-local.mjs` is
5,966,614 B (the first record, packed from the main checkout, was 5,966,636 B: its `dist/index-apiKeys.js` is 4 B
larger because of a git-ignored `.env`, plan 01 "Current state").

| Item | `node_modules` |
|---|---|
| `react` + `react-dom` only | 7.6 MB |
| plus `@rankingcoach/vanguard` | **167.0 MB**, 26 top-level packages (react, react-dom, scheduler and the 23 added; the first record said 25) |
| `lucide-react` (inlined into `dist`; only `src/common` uses it) | 49.4 MB |
| `@rankingcoach/vanguard` itself | 38.4 MB |
| `date-fns` (inlined into `dist`) | 24.6 MB |
| `typescript5` (codemod CLI only) | 23.4 MB |
| `core-js-pure` (through `imask`) | 15.2 MB |

File counts in this set come from two methods and are marked "about" where they differ: a plain search of import
lines, and the run-time import graph (type-only imports removed).

Seven packages are both inlined into `dist` and listed in `dependencies` (`lucide-react`, `date-fns`, `htmlparser2`,
`domhandler`, `dom-serializer`, `diff`, `uqr`): the consumer installs a copy it never executes, and a consumer that
uses the same library itself bundles it twice. Twenty-nine more are inlined from `devDependencies`; twelve are
undeclared and resolve only through hoisting (`pnpm-workspace.yaml:1-3` says so).

## 4. Tests

| Run | Result |
|---|---|
| `pnpm exec vitest run --project storybook` | 627 files, 2,970 tests, 161 s. 2,968 pass; 2 fail under full load |
| The two failing files run alone | 32 of 32 pass |
| The two | `src/core/Tabs/_TabsVisual.stories.tsx › Overflow Scroll`, `src/core/Popover/PopoverPopper/_TooltipParity.stories.tsx › Computed Styles Match Mui In Vanguard Theme` |

Recorded in [`baseline/storybook-2b683654.json`](baseline/storybook-2b683654.json). A failure of these two under
full load is a retry, not a regression; any other failure is.

**Not run yet** (first step of M0, see 02 §7): the `spec` project (809 files), `scripts` (45), `codemods` (10),
`knob-sweep` (1), and `agentic-plans/mui-upgrade-gates/package.sh`. Eleven `scripts` specs skip without a fresh
`dist`; one now exists.

## 5. Not measured, and why it matters

| Gap | Consequence | Closed by |
|---|---|---|
| Consumer bundles. rc-webapp's `app-build` on disk is from 10 December, before Vanguard 5; Dineful's `.next` is from 13 December. | No "before" for bundle size in either app. | rc-webapp plan step 0; Dineful plan step 1 |
| Run-time speed (mount, style recalculation, first icon). | Size work could slow rendering unnoticed. | 02 §5 |
| Pixels. No screenshot baseline exists in any of the three repos. | "Looks the same" cannot be checked. | 02 §4 |
| Bundlers other than esbuild. rc-webapp uses Vite 7 (Rollup); Dineful uses Turbopack. | esbuild numbers explain causes; they do not predict what another bundler ships. | 02 §2 |
| Which inlined libraries a consumer also installs. | Unknown amount of double-bundled code. | 02 §3 |

## 6. Reproduce

```sh
# from the repository root, on a clean tree
pnpm run build-lib
# the output directory must be new, empty, or one the probe made itself (it refuses anything else);
# for an archive: --archive <path.tgz> --out <result.json> instead of the two positional arguments
node agentic-plans/base-library/tools/treeshake-probe.mjs "$PWD" /tmp/vg-probe --check agentic-plans/base-library/baseline/treeshake-2b683654.json
pnpm exec vitest run --project storybook --reporter=dot --reporter=json --outputFile.json=/tmp/vg-stories.json
npm pack --ignore-scripts --dry-run --json
```
