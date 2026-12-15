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
| Tier manifest `src/tiers.json`, reviewed | written 2026-12-15, review by a person asked (inbox `review-manifest-tiers`) | 339 folders: 2 engine, 63 primitives, 55 core in `src/core` (40 composites, 15 infrastructure), 24 core in `src/common`, 195 common; 97 shared files, 77 `pure` and 20 `host`. Boundary gate in report mode: 188 baseline entries (`baseline/tier-boundary.json`), spec 21 tests. `closure-check`: 127 entries, 94 with a deny-list hit (`baseline/closure-check-2b683654.json`). Judgement calls: `tiers-review.md` |
| `tools/pack-local.mjs`, first control archive, BL-G2 on it | not started | |
| Release-style build equals published `…release-5-0.2814` | not started | |
| `vite-probe`, `css-stats`, `package-footprint`, `closure-check`, `lock-diff`, `verify-install`, `dup-check`, `bundle-diff`, `pixel-sweep` | not started | |
| `perf` project and baseline | not started | |
| Vanguard pixel sweep of the control (twice) | not started | |
| rc-webapp, side R0: fresh install of the published 2814, all story tests | done 2026-12-15 | 3,840 tests: 3,816 pass, 24 fail; 12 of the 24 also fail alone (8 files), 12 are load-sensitive. Evidence: rc-webapp `tmp/artifacts/2026-12-15-radu-vanguard-base-rc-webapp-before/` |
| rc-webapp: rest of side R0, harness, side C0, zero-difference install | not started | rc-webapp plan |
| Dineful skeleton install | not started | Dineful plan |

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

## Reviews

### 2026-12-15, independent review by Codex (GPT-6.2), read-only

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
