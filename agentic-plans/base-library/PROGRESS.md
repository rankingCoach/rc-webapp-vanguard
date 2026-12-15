# Progress

**Local only for now: do not push `release/5.0-radu`, do not start a TeamCity publish.** Owner's instruction of
2026-12-15 (README, BL-O10). Commits are local.

Status words: `not started`, `in progress`, `done`, `blocked (reason)`.

## Milestones

| # | Milestone | Status | Control | Candidate | Evidence |
|---|---|---|---|---|---|
| M0 | Baselines, harness, tier manifest, walking skeleton | in progress | `2b683654` | none yet | See "M0 detail" |
| M1 | Lean entries and package hygiene | not started | | | |
| M2 | Theme engine and default theme | not started | | | |
| M3 | Boundary gate, stylesheet products | not started | | | |
| M4 | Open contract, extension, server components | not started | | | |
| M5 | Dineful pilot | not started | | | |
| M6 | Agent surface | not started | | | |
| M7 | Libraries | not started | | | |

## Where the work stands (written 2026-12-15, 12:40; the charger was disconnected again at 12:30, battery 45 %)

Read this first when a session starts. It is replaced, not appended to, each time the state changes.

**M0 is not done.** Done and committed: the baselines, the control archive of `2b683654` with BL-G2 green in the
gate environment and re-measured with the repaired tools, the release comparison, the tier manifest, the tools of
plan 02, the perf harness, the Dineful walking skeleton; in rc-webapp the build side and the test side of R0 (probes,
Vitest and story records). The review repairs F1, F2, F5 and the lock are committed. Open: repairs F3 and F4, the
pixel sweeps (Vanguard control and rc-webapp), a candidate archive with a green gate and a green comparison, sides
C0 and K0 in rc-webapp, `side.sh` and `compare-sides.mjs`, review part 2.

**Uncommitted work of lanes that were running** (do not discard; a lane that died leaves only these files):

| Lane | Files in the working tree | What it was doing | To resume |
|---|---|---|---|
| F3 (Vanguard and rc-webapp) | `tools/dup-check.mjs`, `bundle-diff.mjs`, `next-adapter.mjs`, `tools/_selftest/{bundle-diff,dup-check,next-adapter}.selftest.mjs`, `_selftest/fixtures.mjs`; rc-webapp `build-all.sh`, `build-manifest.mjs`, `vite.stats.config.ts`, `entry-closure-check.mjs`, `scripts/vanguard-base/theme-build-capture.sh` | review findings 6, 7, 10 to 12, 17 to 21, 26, 30; it was waiting for an R0 rebuild | a new lane with the F3 brief: verify each file against its finding, run the self-tests, re-derive the R0 bundle, duplicate and entry reports |
| F4 (rc-webapp) | `story-captures.mjs`, `pixel-probe.mjs`, `capture-list-selftest.mjs`, the plan file | findings 9, 22, 31 and seven plan corrections; it was measuring which stories really stay busy (8 parts) | a new lane with the F4 brief |
| D2 (Vanguard) | `tools/pixel-sweep.mjs`, `pixel-sweep.README.md`, `pixel-sweep-selftest-probe.mjs`, `vanguard-captures.mjs`, `vanguard-pixel-probe.mjs`; output in `~/Projects/vanguard-packs/pixels/2b683654/` | the control sweep with captures made stable by construction; it had measured flag rates at 1, 4 and 8 workers and restarted the first part at 12:32 | a new lane starting from the steering note of 11:10 in the D2 thread; its numbers are in `pixels/2b683654/logs/` |

**Next steps in order:** (1) run the `scripts` Vitest project once in the main checkout: it must be green again after
the perf harness left TypeScript (`b2ca9013`); (2) pack the candidate with the repaired tools,
`node agentic-plans/base-library/tools/pack-local.mjs --label candidate --gate-node ~/.nvm/versions/node/v22.20.0/bin --gate-npm-scripts`
(background limit two hours: its heavy steps queue), and read its `verdict`; (3) commit F3, F4 and D2 when they
report; (4) rc-webapp: apply the test lane's plan corrections (run validity, the 8-test baseline, counts), write
`side.sh` and `compare-sides.mjs`, the R0 capture pass, sides C0 and K0; (5) review part 2 by Codex (pixel-sweep,
perf, test-report-diff, the probes, the side scripts), then the M0 evidence.

**Decisions the next session must know:** no M0 gate result counts as green until its tool is repaired and the result
is taken again. The first candidate `61440d08` failed BL-G2 on the manifest and `90b4fb58` was built but never
gated; both folders stay in `~/Projects/vanguard-packs/` as evidence. Run-time benchmarks gate in pair mode only, on
mains power. Baselines of the tier gate and the closure check are checked against a commit
(`--check-against-ref`), first usable from `97fa9d46`.

## M0 detail

| Item | Status | Result |
|---|---|---|
| Branches `-radu` in four repositories | done 2026-12-14 | README, table at the top |
| `pnpm run build-lib` on `2b683654` | done 2026-12-14 | passes, 171 s, no tracked file changed |
| Import cost baseline (esbuild) | done 2026-12-14 | `baseline/treeshake-2b683654.json`; 00 §2; `--check` passes against itself |
| Stylesheet and package baseline | done 2026-12-14 | 00 §1 and §3 |
| Install footprint baseline | done 2026-12-14 | 167.0 MB; 00 §3 |
| Storybook tests, all | done 2026-12-14 | 2,970 tests; 2,968 pass in the full run, 2 pass alone; `baseline/storybook-2b683654.json` |
| `spec`, `scripts`, `codemods`, `knob-sweep` projects | done 2026-12-15 | `spec` 8,073 tests in 809 files, 8,071 pass; `scripts` 408 in 45, 407 pass; `codemods` 314 in 10, all pass; `knob-sweep` 50 in 1, all pass. The 3 failures come from this machine, not from the code: two locale specs expect `1.3K` and Node 24 (CLDR 48) gives `1.3k` (they pass under Node 22); the WordPress packed-declarations check needs install scripts and `~/.npmrc` sets `ignore-scripts=true` (it passes with `npm_config_ignore_scripts=false`). `baseline/vitest-2b683654.json` |
| Tier manifest `src/tiers.json`, reviewed | written 2026-12-15, review by a person asked (inbox `review-manifest-tiers`) | 338 folders: 2 engine, 63 primitives, 54 core in `src/core` (40 composites, 14 infrastructure), 24 core in `src/common`, 195 common; 97 shared files, 77 `pure` and 20 `host`. Boundary gate in report mode: 188 baseline entries (`baseline/tier-boundary.json`), spec 21 tests. `closure-check`: 127 entries, 94 with a deny-list hit (`baseline/closure-check-2b683654.json`). Judgement calls: `tiers-review.md` |
| `tools/pack-local.mjs`, first control archive, BL-G2 on it | done 2026-12-15 | Control `2b683654`: `~/Projects/vanguard-packs/2b683654/rankingcoach-vanguard-5.0.0-rc.1.tgz`, sha256 `fa47e492…5e771726`, 5,966,614 B, 6,172 files, `manifest.json` beside it. BL-G2 passes in the gate environment of plan 01 §1 (Node 22.20.0, pnpm pinned, install scripts on; 492 s): `spec` 8,073 of 8,073, `scripts` 408 of 408, `knob-sweep` 50 of 50, fixtures 176 of 176, 0 unexpected findings. On the machine defaults it is red for the three environment reasons of plan 01 §1 |
| Release-style build equals published `…release-5-0.2814` | done 2026-12-15 | Yes: two release-style builds have the published archive's sha256 `e951ae5a…132a985b`. The local control differs from it in one place, the `version` field of `package.json`. See "M0: is a local build the published build?" below |
| `vite-probe`, `css-stats`, `package-footprint`, `closure-check`, `lock-diff`, `verify-install`, `dup-check`, `bundle-diff`, `pixel-sweep` | done 2026-12-15 | Committed with baselines on the control archive: `css-stats`, `package-footprint`, `vite-probe`, `closure-check`, and `treeshake-probe` now reads an archive. The four size baselines were re-recorded on 2026-12-15 from the control archive with the repaired tools (151 import-cost cases in integer bytes; the 15 fixed cases equal the 2026-12-14 values in KB; an earlier archive run differed by 0.1 KB in 5 cases, within tolerance, cause not found). Committed: `lock-diff`, `verify-install`, `pixel-sweep` (with `vanguard-captures` and the Vanguard probe), `dup-check` and `bundle-diff` (Rollup adapter; the Next.js adapter is in work). `perf` is its own row |
| `perf` project and baseline | done 2026-12-15 | `tools/perf/` runs 11 scenarios (38 metrics) on an installed archive; 36 metrics have a session spread of at most 10 %, the two `type3` metrics of the Select are informational. An A/A pair is within ±3.5 %. A check against the stored baseline two hours later read up to 34.5 % slower on battery: the gate is the pair mode, a stored baseline is a smoke signal. `baseline/perf-2b683654.json` |
| Vanguard pixel sweep of the control (twice) | not started | |
| rc-webapp, side R0: fresh install of the published 2814, all story tests | done 2026-12-15 | 3,840 tests: 3,816 pass, 24 fail; 12 of the 24 also fail alone (8 files), 12 are load-sensitive. Evidence: rc-webapp `tmp/artifacts/2026-12-15-radu-vanguard-base-rc-webapp-before/` |
| rc-webapp: rest of side R0, harness, side C0, zero-difference install | in progress | Side R0, 2026-12-15: builds B1 to B5 (app, nexus, components, widgets, editor bridge) pass; **B6 to B9 (widget image, widget preview, design runtime ×2) fail on the published package** with a missing export, so they are red on the control (inbox `builduri-b6-b9-rosii`). `tsc` 0 errors. Themes: 84 themes, 410 files, same manifest in two runs. Duplicates: 14 packages bundled from two or more paths, 28 possible overlaps with Vanguard's inlined copies. Build-side harness committed (rc-webapp `0cebf192edf`, `6f97e477b29`); `dup-check` and `bundle-diff` committed here. In work: Vitest specs, probes, static Storybook, captures. Then `side.sh`, `compare-sides`, side C0 |
| Dineful skeleton install | done 2026-12-15 (recorded; three inbox items open) | The control archive installs with pnpm 12 after two `allowBuilds: false` entries (the package `postinstall`, `core-js-pure`); `verify-install` passes (6,172 of 6,172 files). `next build` passes with no new warning; no hydration warning. Skeleton route (Button, Text, provider): 3 chunks beyond the shared ones, 398,186 B raw / 114,815 B gzip, 1.10 × the esbuild `Button` case; `static/chunks` grows from 848 to 2,895 files; the Vanguard sheet (1,059,977 B) is linked by the skeleton route only. **Leak confirmed:** after client navigation away from the skeleton the sheet stays in the document and `h3{margin:0}` removes 8 px on a host page. A server import of a flat entry fails the build (`createContext is not a function`). Dineful gates G10.5 and G10.7 are red as written (inbox `dineful-gate-g10-formulare`). Dineful `PROGRESS.md` and `2026-12-15-findings-01.md` |

## M0: is a local build the published build? (plan 01 §2, commit 2b683654, measured 2026-12-15)

Evidence: `~/Projects/vanguard-packs/2b683654/release-comparison/` (script `release-style.sh`, comparer
`compare-archives.mjs`, logs, the three archives); control archive and manifest in `~/Projects/vanguard-packs/2b683654/`.

| Archive | How it was made | sha256 | Bytes | Unpacked | Files |
|---|---|---|---|---|---|
| published `5.0.0-rc.1-release-5-0.2814` | `npm pack` from npm.rankingcoach.com; integrity `sha512-/4WNkXOE…Z1vAog==`, the same string rc-webapp's `html/react/package-lock.json` records | `e951ae5a…132a985b` | 5,966,629 | 19,722,873 | 6,172 |
| release-style build 1 | detached worktree, Node 22.20.0, pnpm 11.5.1, `pnpm install --frozen-lockfile --ignore-scripts`, `npm version 5.0.0-rc.1-release-5-0.2814 --no-git-tag-version`, then `npx npm@11.6.2 pack --ignore-scripts=false` (its `prepare` runs `pnpm run build`, as `npm publish` does on CI) | `e951ae5a…132a985b` | 5,966,629 | 19,722,873 | 6,172 |
| release-style build 2 | the same again in the same worktree, after deleting `dist`, `dist-wordpress`, `.vg-build` | `e951ae5a…132a985b` | 5,966,629 | 19,722,873 | 6,172 |
| local control (`pack-local.mjs --ref origin/release/5.0 --label control`) | detached worktree, Node 24.14.1, pnpm 11.5.1, npm 11.11.0, version unchanged, `pnpm run build`, `npm pack --ignore-scripts` | `fa47e492…5e771726` | 5,966,614 | 19,722,856 | 6,172 |

Full hashes: published and release-style `e951ae5abbf34541b707dff644d8cdea40eec91cd01246da767eb394132a985b`;
control `fa47e49259ac4f7e7224c46c0c497d1f125b4c16297bab9fd45ff85b5e771726`.

**Release-style vs published: identical.** The whole `.tgz` has the same sha256 (so every file, the file list and even
the gzip stream are equal), although the release ran on ubuntu-latest x64 and this build on macOS arm64.

**Local control vs published: one file.** Same 6,172 paths. The only differing file is `package.json`
(61,587 → 61,570 B), and the difference is the version string only (`compare-archives.mjs --version-a
5.0.0-rc.1-release-5-0.2814 --version-b 5.0.0-rc.1`: "version-only"). Every file under `dist/` and `dist-wordpress/`,
including both `vanguard.css`, is byte-identical between Node 24 and Node 22. The version string occurs in no shipped
file except `package.json`: `vite.config.lib.ts:207` defines `__APP_VERSION__`, but nothing in `src/` uses it.
**This is the known, accepted difference between "local" and "published": `package.json` `version`, nothing else.**

**Reproducibility.** Four builds of 2b683654 were compared: release-style 1 and 2 (identical archives), the control,
and the build in the main checkout of 2026-12-14 that `00-baseline.md` measured. Their `dist/` and `dist-wordpress/`
are identical except one file: `dist/index-apiKeys.js` of the main-checkout build (69 B instead of 65 B). That
checkout has an untracked, gitignored `.env` with an empty `VITE_GOOGLE_MAPS_API_KEY`. The build therefore compiles
`googleMapsApiKey: ""` there and `googleMapsApiKey: void 0` in a fresh worktree (and on CI). That accounts for the
+4 B in the baseline's `dist` total and the 22 B difference in archive size. `dist/index-Parser2.js` (known issue
1.7) was identical in all four builds: the residual non-determinism was not reproduced here.
The build metadata is *not* reproducible: `.vg-build/module-graph.dist.json` (not shipped) differs between
release-style builds 1 and 2 in 46 of 3,235 entries. This is because the `moduleGraph` plugin writes chunk names
before `deterministicChunkNumbering` re-numbers same-name groups. In one build, 430 dist chunk names in the graph
differ from the shipped names. `pack-local.mjs` re-applies the numbering rule when it writes `inlined-modules.json`.
After that, both builds agree on all 3,235 chunk names and modules.

**Absolute paths.** No shipped file of the control archive contains the worktree path, the repository path or
`/Users/radu` (`manifest.json` → `absolutePathHits`, all empty). The published archive contains no `/Users/`,
`/home/runner`, `vanguard-packs` or `.work/` string.

**Consequences.**
- A local archive of a commit equals the published package of that commit except for `package.json` `version`.
  Comparisons between control and candidate need no normalisation beyond that.
- Build inputs outside git change shipped bytes: `.env` (at least `VITE_GOOGLE_MAPS_API_KEY`) and, per the build
  stamp, `.vanguardrc`. Building in a fresh worktree (as `pack-local.mjs` does) avoids both. A build in the main
  checkout is not comparable with a worktree build.
- Plan 01 "Current state" needs a correction: the version is defined but not compiled into any shipped file. Also,
  Node 22 vs 24 makes no byte difference in the package; it matters only for the tests (two CLDR specs, see BL-G2).

## Sign-offs (README §8)

| # | Item | Asked | Answer |
|---|---|---|---|
| 1 | Layered stylesheets as additional products | 2026-12-15, by Radu | Agreed by the owner of `release/5.0` |
| 2 | New exports: lean tier paths, capability entries, theme entries | 2026-12-15, by Radu | Agreed by the owner of `release/5.0` |
| 3 | Packaging changes of plan 03 §7B (versioning, codemods, WordPress, peers) | 2026-12-15, inbox `pachete-separate` | "lasam asa cum e": it stays as it is. Only 03 §7A is done; nothing of 7B starts |
| 4 | Class-name hash (two collisions today) | 2026-12-15, inbox `hash-clase` | "lasa asa momentan, vom repara ulterior": the hash is not changed now; new sheets are checked for collisions |
| 5 | What an omitted preset means | 2026-12-15, inbox `preset-omis` | "look classic": an omitted preset stays `classic`; new hosts name `preset: 'default'` |
| 6 | How the branch returns to `release/5.0` | 2026-12-15, inbox `intoarcere-branch` | "totul ramane pe -radu pana la final! Eu ma ocup de push": all work stays on the `-radu` branches until the end; Radu pushes |
| BL-O10 | Does a push publish? | 2026-12-15 | No: builds and publishes are started by hand in TeamCity. Work stays local for now; nothing is published |

## Open decisions (README §3)

Decided on 2026-12-15: BL-O1, BL-O2, BL-O4, BL-O7, BL-O10, and through the decision inbox BL-O3, BL-O5, BL-O6 and
BL-O12 (README §3). BL-O8, BL-O9 and BL-O11 are open; the plans follow the defaults.

Two more inbox answers of 2026-12-15 concern rc-webapp and are recorded in its worklog: no change to
`optimizeDeps.include` for now (`optimize-deps`: "momentan nu"), and the 12 story tests that fail on the published
package stay as the baseline, the candidate must show the same failures (`teste-care-pica`).

## Found on the way, to report upstream

- Two CSS module class tokens are each defined by two components in the current build (`container_9N`, `hr_yd`):
  00 §1, 05 "Current state".
- `build:analyze` promises a file nothing writes; `skills/vanguard/SKILL.md` and the `llms.txt` header describe
  import paths that no longer exist: 07 "Current state".
- `react-is` is imported by two shipped files (`dist/index-prop-types.js`, `dist/index-factoryWithTypeCheckers.js`:
  prop-types inlined into `dist`) and is not declared by the package. A consumer that does not have it by chance
  fails to resolve it; the probes install `react-is@16.13.1` themselves (`tools/probe-cases.mjs`).
- The `moduleGraph` plugin writes chunk names before `deterministicChunkNumbering` renames them: 430 of 3,235 names
  in `.vg-build/module-graph.dist.json` are not the shipped file names. A gate that attributes code to a shipped
  chunk by name from that graph may attribute it to the wrong file (02 "Current state").
- Production code imports from outside the product roots: `core/AnimatedConditional` imports
  `src/test-utils/timings.ts`, `core/DateRangePicker` imports `src/app-loaders/load-component/moment.config.ts`,
  and `core/SvgImage` calls `require` with a non-literal path (`tiers-review.md` §6).
- The main checkout's `storybook-static/` is a build of September 2025 (Storybook 9.1.3, 400 stories).
- From the Dineful walking skeleton (pnpm 12.16.1, Next.js 16.4.6 with Turbopack):
  - pnpm stops an install of the archive with `ERR_PNPM_IGNORED_BUILDS` (Vanguard's `postinstall`, and
    `core-js-pure` through `imask`) and asks for approval of the package's agent skills on every install.
  - A server import of a flat entry fails `next build`: `(0, n.createContext) is not a function` (06 §5).
  - `vanguard.defaults` sets `font-family` on the host's `<html>` while a provider with `preset: 'default'` is mounted
    (05 §3).
  - After client navigation the stylesheet and `window.translationHelper` stay; `h3{margin:0}` removes 8 px on a host
    page (05 §3).
  - Turbopack's CSS step rewrites the layer statement into `@layer vanguard.defaults{…}` plus
    `@layer vanguard.preset,vanguard.config;` (05 §3).
  - Packages Vanguard inlines that Dineful bundles as well: `entities`, `inline-style-parser`, `style-to-js`,
    `style-to-object`, `tslib`; also direct Dineful dependencies: `@react-google-maps/api`, `jszip`,
    `libphonenumber-js`, `lucide-react` (BL-O6, as information).
  - The flat `Button` costs 1.10 × its esbuild gzip under Turbopack and adds 2,047 files to `static/chunks` (03).

## Reviews

### 2026-12-15, M0 review of the harness, part 1, by Codex (gpt-6.3-astra), read-only

Given the diffs of the three repositories and the gates, not the conclusions. Scope: every committed tool except
`pixel-sweep`, the Vanguard capture list and probe, and `perf` (still in work; part 2 covers them together with the
rc-webapp test tools and the side scripts). Full text: [`reviews/2026-12-15-m0-part1-codex.md`](reviews/2026-12-15-m0-part1-codex.md).

Result: 10 blockers, 17 major and 4 minor findings, nearly all of one kind: a tool reports "no difference" or
"pairable" on missing, empty, stale or mismatched evidence, or can bless its own baseline. The orchestrator reproduced
findings 1 and 4 as described before acting. Found sound: the control archive and its hashes, the release
comparison, the control gate record, both theme manifests, the five R0 build digests, the heavy-run log (no overlap).

| Findings | Repair | State |
|---|---|---|
| 8, 29: the heavy-run lock could admit overlapping runs | recovery mutex, owner = pid and start time, left-behind processes stopped, wall-clock limit, one logged end | done (`6a4660c7`), tested with six simultaneous waiters on a stale lock |
| 1, 2, 3, 13, 14, 15, 16, 27, 28, 4 (size tools): pairing, the missing candidate comparison, install verification, cases generated from the manifest, lockfile contract | lane F1 | done (`4b7e4ca7` to `08d14951`): all 11 reproduced on the old tools and closed; 7 self-tests, 129 expectations; the orchestrator re-ran the tampered-manifest pairing (exit 3, was 0). Control re-measured without a rebuild; 151 import-cost cases. Not yet exercised on a real candidate |
| 4, 5, 23: tier gate and closure check | lane F2 | done (`902a7928`, `97fa9d46`): reproduced and closed; cycles are components (5 entries, 26 folders), outside imports 14, baseline 190; the closure check compares 1,117 exact modules and gives the same verdict on three graphs of the commit; spec 32 tests, self-test 28 cases. The first `--check-against-ref` must name this commit or a later one |
| 6, 7, 10, 11, 12, 17 to 21, 26, 30: consumer build tools in Vanguard and rc-webapp | lane F3 | in work |
| 9, 22, 31: rc-webapp capture list, pixel probe, plan install lines | lane F4 | in work |
| 24, 25: Dineful boundary check | lane F5 | done (Dineful `fd3f7fc5b`): 11 bypasses reproduced and closed; self-test 38 → 99 cases; the check passes on the committed skeleton |

Each repair starts by reproducing the finding and ends with a regression self-test that keeps the false green closed.
No M0 gate result is counted as green until its tool's repair is committed and the result is taken again.

### 2026-12-15, independent review of the plan set by Codex (GPT-6.2), read-only

Given the plan set and the three repositories, not the reasoning behind them. It verified a sample of the factual
claims and found six blockers and thirteen major points. What changed because of it:

| Finding | Change |
|---|---|
| A registration import in the consumer fails silently per bundle, server graph and test module graph; CSS imports are not a reliable place for it | 03 redesigned: today's paths stay compatible, lean paths are new, the registry is process-wide, rc-webapp edits nothing, an entry fixture proves four bundlers on the packed archive |
| A development warning would miss most `Text` behaviours; validators also run outside React; importing `PhoneNumber` must not decide whether a field validates | 03: lean behaviour is a written table with its own spec project; lean phone validation throws; characterisation covers both modes |
| The Sass copy list was incomplete (`btn_def`, `logos`, 13 generator modules), gulp has no load path, a failed theme can go unnoticed | 04: file set found by following imports, a legacy and a modern entry, the real gulp task compared by file list and bytes |
| Adding a layer to the shared generator, anchoring globals or changing the hash would change `style.css` | 04, 05: new sheets carry their own statement; `style.css` gated by sha256; hash change is the owner's decision (BL-O12) |
| The release gate would run on a different pack than the consumers install; version and Node differ from the release | 01: build once, pack once, gate with `PACKAGE_FIXTURE_TGZ`, verify installed files, release-style comparison |
| Pixel gate can pass on two identical error pages or stale builds; exclusions recomputed on the candidate hide regressions | 02 §4: validity assertions, frozen exclusions, identical inventory, rebuild keyed to the archive hash |
| Probe bypassed `exports`, had no `--check`, counted unreachable chunks as lazy; esbuild does not predict other bundlers | Probe rewritten and re-run (DataTable has 0 lazy chunks); Vite and Next.js measured as well |
| Input, Select, DatePicker and Modal import the translation service themselves | 03 §3 inventory (26 files); their lean targets marked provisional |
| One neutral value per variable cannot guarantee identical paint; a provider with no config inherits | 04 §3 rule tightened, scoped defaults allowed; 04 §5 names the preset instead of changing the default |
| Layer and `!important` statements too broad; a second Vite pass cannot keep rule order; collisions are real | 05 §3: projection from tagged rules, corrected statements, collision audit (2 found and verified) |
| `'use client'` does not cover the root barrel, `export *` forwarders or compound parts on the server | 06 §5 |
| A blanket `slotProps` rule does not fit Button, Link, Input, Menu, Tabs; `render` semantics already decided | 06 §1: per-component contract tables, §41.5 kept, declared variants only |
| `lucide-react` peer range conflicts with Dineful; an extra export does not remove WordPress files; removals need a versioning decision | 03 §7 split into 7A (safe in 5.x) and 7B (needs decisions and the WordPress consumer) |
| Milestones depended on a manifest scheduled later; primitives may import primitives; integrations unclassified | Manifest moved to M0; rule corrected; `integration` class added |
| Daily merges mix upstream changes into the comparison | Control and candidate from the same upstream commit in every loop |
| Accessibility, right-to-left, built-in strings, forced colours, platforms, rollback missing | README §10 (BL-G11) and §7 |

Not verified by anyone yet: TeamCity's branch triggers; that a release-style local build equals the published
package; the WordPress consumer; Turbopack's handling of the directive on forwarders; byte parity of all themes; the
lean size targets.

### 2026-12-15, findings from writing the rc-webapp plan (Opus)

The agent that wrote `rc-webapp/plans/2026-12-14-vanguard-base-library-integration.md` checked the master set against
that repository. Changed because of it: evidence paths follow rc-webapp's `tmp/` rules (01 §3, 04 §8);
`mixins.scss` is split instead of moved, because it imports rankingCoach partials by bare name (04 §2.2); themes are
compiled by three toolchains there, and from M2 the control side needs its own worktree (04 §2.6, §8); bundle
tolerance is 0 per entry (02 §1); every build that contains Vanguard code is compared, not two (02 §3); the deploy
does not install before the theme build by itself (04, risks).

Two things block running anything in rc-webapp and are in its plan: Playwright 1.65.1 needs a Chromium build that is
not installed on this machine, and the IDE's `rsync-webapp` watcher has no exclude for `tmp/`, so with PhpStorm open
it would copy every build and capture to the `rpn` workspace.

### 2026-12-15, findings from writing the Dineful plan set (Opus)

Changed because of it: only entries that can reach a capability are routed through the registration, so `./config`
stays lean (03); blocks classified `core` get a lean path wherever their folder sits, `SurfaceCard` included (05 §1);
the host layer statement starts with `properties` (05 §3, 08); the list of unanchored rules was wrong and is
corrected from a scan of the built sheet (05); Dineful is captured on a production build and the pixel tool takes a
setup hook and navigation steps (02 §4).

## Log

- 2026-12-15, 06:31: **BL-G2 failed on the first candidate archive** (`61440d08`): `scripts/_tier-boundary.spec.ts` reported
  "manifest names a missing folder: core/ChromaSquare". The directory is empty and untracked in the main checkout, so
  the spec passed there and failed in the clean worktree the archive is built from. Everything else in that gate run
  passed (`spec` 8,073 of 8,073, `knob-sweep` 50 of 50, fixtures 176 of 176, `scripts` 428 of 429). Fixed in the
  manifest and the gate; the candidate is packed again from the fixed commit. Lesson kept: gates are judged in the
  clean worktree, never in the main checkout.
- 2026-12-15, 06:38 to 08:04: the first part of the Vanguard control pixel sweep hung at capture 2,950 of 2,975 and
  held the heavy-run lock for 86 minutes; the orchestrator stopped it. The lock now serves waiters in arrival order
  and stops any run that holds it for more than two hours (`tools/with-heavy-lock.sh`).
- 2026-12-15: every heavy run (build, test suite, install, capture sweep) of every lane goes through `tools/with-heavy-lock.sh`; the record of runs is `~/Projects/vanguard-packs/heavy-log.tsv`.
- 2026-12-15, 04:20: scheduled run started. The six inbox items were answered; answers applied to README §3 and §8
  and to the sign-off table above. `origin/release/5.0` is still `2b683654`: no merge needed, the control is
  `2b683654`.

- 2026-12-15: rc-webapp story tests run on the published package (side R0). 12 tests fail there before any change
  of this program; they are the baseline, not regressions. A fresh `node_modules` needs two warm-up runs before a
  story run counts (rc-webapp plan §4.5).

- 2026-12-14: plan set written; baselines measured; nothing built.
- 2026-12-15: Radu confirmed BL-O2, the sign-offs 1 and 2, and BL-O10; asked for the plans to be committed and for
  rc-webapp's Storybook tests to be run.
- 2026-12-15: independent review; plans 01 to 07 and the README revised; probe rewritten and baseline refreshed.
- 2026-12-15: experiment for plan 03: a bare registration import inside a re-export forwarder is dropped by Vite /
  Rollup even when the registration module is listed in `sideEffects`; an identity function exported by the
  registration module is kept by esbuild and Vite, keeps object identity between compatible and lean paths, and
  tree-shakes when unused. Plan 03 uses the identity function.
