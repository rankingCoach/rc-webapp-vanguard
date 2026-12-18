# Vanguard as a base component library: master plan

Date: 2026-12-14, revised 2026-12-15 after an independent review. Author: Radu Petrusan (with Claude).
State: **plan only, nothing built.** Baselines measured.

Branches (work happens only on these; none is pushed):

| Repo | Base | Working branch | Where |
|---|---|---|---|
| `rc-webapp-vanguard` | `release/5.0` @ `2b683654` | `release/5.0-radu` | this checkout |
| `rc-webapp` | `feature/vanguard-5` @ `bf141f65b52` | `feature/vanguard-5-radu` | `~/Projects/rc-webapp` |
| Dineful | `fiscal-by-country-plans` @ `5b39955f1` | `fiscal-by-country-plans-radu` | worktree `~/Personal/Projects/Dineful-radu` (the main checkout had uncommitted work when the worktree was created and stays untouched) |
| `ddd-admin-ui` | `origin/main` @ `3aae480` (0.24.0) | `main-radu` | `~/Projects/DDD/ddd-admin-ui` (the checked-out fix branch was 84 commits behind) |

Background and the decisions behind this plan: <https://claude.ai/artifact/2UhyxRRVg5eGdGT61XyneE> ("Shared UI Direction").

IDs in this set carry the prefix `BL-` (base library) so they do not collide with the `D*` / `G*` / `F*` IDs already
used in this repo, which mean other things.

## 1. Goal

Vanguard becomes the one component foundation that dozens of projects and UI libraries build on:

- **Lean.** Importing a primitive costs what the primitive needs and nothing else. No duplicated code in a consumer's
  bundle, no dead weight in its `node_modules`.
- **Themed from outside.** Every component reads a fixed list of CSS variables. The project owns the values; Vanguard
  ships a default so it works with no project theme.
- **Tiered.** Primitives, core composites and product blocks are separate tiers with enforced import direction.
- **Open enough to build on.** Libraries (`ddd-admin-ui`, `ddd-clouddrive`) and projects (rankingCoach, Dineful) can
  place, wrap and extend components without forking them.
- **Usable by agents.** An agent can discover components, follow the rules and produce a good-looking screen, and
  a checker can tell when it did not.

**Done means:** rankingCoach runs on the changed Vanguard with no functional or visual difference; Dineful shows one
admin page built only from Vanguard components that a person cannot tell from the original; the size budgets in
[`02`](02-performance-harness-and-budgets.md) hold; and every gate in §6 is green.

## 2. What was measured

Full numbers and how to reproduce them: [`00-baseline.md`](00-baseline.md). The headline:

| What a consumer imports | JS it gets (minified / gzip) | Lazy chunks added to its build |
|---|---|---|
| `Text` | 170 KB / **63.4 KB** | 0 |
| `Button` | 336 KB / **101.6 KB** | 1,021 (5.1 MB of asset modules) |
| `Input` | 544 KB / **163.5 KB** | 1,021 |
| Button + Input + Select + CheckBox + Switch | 566 KB / **171.2 KB** | 1,021 |
| `Tooltip` | 26 KB / 10.0 KB | 0 |
| everything | 3,199 KB / 931 KB | 1,025 |

- One stylesheet for everything: 1,062,581 B (159,369 B gzip).
- Installing the package into an empty project adds **159 MB** to `node_modules` (react + react-dom alone: 7.6 MB).
  `lucide-react` 49 MB, `date-fns` 25 MB and TypeScript 23 MB are installed and are either already inlined into `dist`
  or used only by the codemod CLI.
- Storybook tests: 2,970 tests in 627 files; 2,968 pass in the full run and the other two pass when run alone.
- The two-character hash on CSS module class names already collides: two class tokens are each defined by two
  different components.

The tree-shaking itself works (`Tooltip`, `DataTable`, `SurfaceCard` are small). The weight comes from what the
smallest components import: the HTML sanitiser and `react-spring` through `Text`, a 1,021-entry asset map through
`Icon`, phone metadata through the input validators, and the translation service from 26 files.

## 3. Decisions

### Taken by the owner (Radu, 2026-12-14)

| ID | Decision |
|---|---|
| BL-D1 | Vanguard is the single source of components for libraries and projects. |
| BL-D2 | The theme is a set of CSS variables owned by the project, on the model of rc-webapp's `default-theme.scss`; Vanguard's default applies when the project sets nothing. |
| BL-D3 | UI libraries use Vanguard components and SCSS that reads the theme. They ship compiled CSS. No Tailwind in libraries. |
| BL-D4 | The theme engine is a Sass module; values are resolved at compile time, as today. |
| BL-D5 | Vanguard's stand-alone look is `default`. |
| BL-D6 | `ddd-admin-ui` takes Vanguard as a peer dependency (the plan assumes its owner agrees). |
| BL-D7 | Work only on `-radu` branches. Order: change Vanguard, build a local npm package, prove rankingCoach unchanged, then integrate Dineful and rebuild one admin page with Vanguard. |
| BL-D8 | (2026-12-16) For now, few modifications in Vanguard: the focus is the integration in rankingCoach. What is left is solved later. Other projects and libraries are integrated afterwards, and what they miss (components, styles) is found then, not guessed now. The classing of plans 03 to 06 that follows from it: [`classing-03-06.md`](classing-03-06.md). |
| BL-D9 | (2026-12-19) The program closes quickly, and its aim is stated again: Vanguard can be included in several projects (rankingCoach, Dineful) and in the `ddd-framework` libraries (`ddd-admin-ui` and its like), and works very well with agentic coding. The strict reading of BL-D8 and the pixel loop per milestone are given up. What is built and how it is proven: [`09-fast-track.md`](09-fast-track.md), which replaces the order and the gates of §5 and §6 where they differ. |

### Decided on 2026-12-15, and what is still open

Radu confirmed on 2026-12-15: BL-O2 (neutral default theme); the owner of `release/5.0` agrees to the new exports
(BL-O1, BL-O7: lean paths, theme entries) and to layered stylesheets as additional products (BL-O4); builds and
publishes are started by hand in TeamCity, and for now the work stays local with nothing published to npm (BL-O10).

Radu answered in the decision inbox on 2026-12-15 (each answer equals the default the plans already followed): an
omitted preset keeps meaning `classic` (BL-O3); the package stays one package, with no separate codemod or WordPress
package and no optional peers for now (BL-O5, BL-O6: plan 03 §7B is not started); the class-name hash stays as it is
and is repaired later (BL-O12); everything stays on the `-radu` branches until the end and Radu does the push (§8.6).
The other rows (BL-O8, BL-O9, BL-O11) are open and the plans follow their default.

| ID | Question | ⚑ Default | Who decides | Plan |
|---|---|---|---|---|
| BL-O1 | How do lean primitives and today's behaviour live in one package? | **Decided.** One implementation, two kinds of entry. Every path that exists today stays compatible (it registers the rankingCoach abilities: translation, markup, assets, phone validation). New lean paths register nothing. **rc-webapp changes no code.** | Radu, with the owner of `release/5.0` | 03 |
| BL-O2 | Which values does the shipped default theme carry? | **Decided.** Neutral values chosen so the hostless `default` look renders exactly as today. rc-webapp keeps its own defaults map. | Radu | 04 |
| BL-O3 | BL-D5 against the code: with no provider the CSS gives `classic`; a provider with no config resolves `classic` or inherits (the README of the config engine says `default`). | **Decided (inbox, 2026-12-15): an omitted preset stays `classic`.** New hosts always mount `VanguardThemeProvider` with `preset: 'default'`, written out. `defaultPreset()` is not changed. | Owner of `release/5.0` | 04 |
| BL-O4 | Cascade layers for component rules. Existing decision D3 rejected `@layer` because unlayered host element rules would win. | **Decided.** Ship layered stylesheets as additional products, built without touching `style.css`. Its bytes are gated by hash. | Owner of `release/5.0` | 05 |
| BL-O5 | Codemod CLI (needs TypeScript 5 at run time), WordPress bundle and the `postinstall` swap inside one package. | **Decided (inbox, 2026-12-15): it stays as it is.** No separate packages for codemods and WordPress in this program; plan 03 §7B is not started. | Owner of `release/5.0` | 03 §7B |
| BL-O6 | Heavy libraries inlined into `dist` (lexical, apexcharts, video.js, lottie, Google Maps, react-spring, rxjs). | **Decided (inbox, 2026-12-15): it stays as it is.** No optional peers in this program (plan 03 §7B.g is not started). The duplicate report of 02 is still produced, as information. | Radu | 03 §7B |
| BL-O7 | Tier in the import path? | **Decided.** Yes for the new lean entries (`@rankingcoach/vanguard/primitives/Button`, `…/core/Modal`). Today's flat paths keep working unchanged and stay compatible. | Radu | 03, 05 |
| BL-O8 | Which theme keys form the contract? | Those read by the engine, primitives and core tiers, generated from source. Header, logo, email and product keys stay rankingCoach's. | Radu | 04 |
| BL-O9 | Which Dineful admin page is rebuilt? | `/admin/emails/[key]` (widest set of controls, data mostly from Next route handlers). Fallback: `/admin/payments/statement`. | Radu | Dineful plan |
| BL-O10 | May `release/5.0-radu` be pushed or published? | **Decided.** Builds and publishes are started by hand in TeamCity; a push alone publishes nothing. The owner's instruction is to work locally for now: no push, no publish, local archives only. | Radu | 01 |
| BL-O11 | Rename `src/primitives` (the behaviour layer) to `src/engine` and move folders to match tiers? | Not now. Too many conflicts with the active stream. Tiers are a manifest; the rename is one mechanical commit later. | Owner of `release/5.0` | 05 |
| BL-O12 | The class-name hash collides today (two tokens). A longer hash changes `style.css` and the class names rc-webapp targets by prefix. | **Decided (inbox, 2026-12-15): leave the hash as it is for now; it is repaired later.** New stylesheet products are checked for collisions and the count is tracked as a metric. | Owner of `release/5.0` | 05 |

## 4. Constraints found in the code

These shaped the plan. Each has a reference in the plan that deals with it.

1. **`release/5.0` moves fast.** 1,971 commits in ten days from one author, 879 merges in the last four. The plan keeps
   changes additive (new files, generated artefacts, new entries) and compares every candidate with a control build
   of the same upstream commit (§7).
2. **Local only for now.** Publishing is manual in TeamCity; the owner wants nothing pushed or published yet (BL-O10).
3. **Several items touch decisions already recorded here:** D3 (no `@layer`), D7 (classic output byte-identical),
   D15 (compat CSS last), G5 (closed exports), the `codemods/_shipping.spec.ts` pin on `typescript5`, the
   `_vanguard-config.spec.tsx` pin on "no config = classic", §41.5 of the architecture document (`render`
   semantics). The plan works beside them and lists the ones that need the owner's sign-off (§8).
4. **rc-webapp has no lockfile in git, a stale `node_modules` on this machine (Vanguard 3.0.0 installed, 5.0 pinned)
   and no visual baseline of any kind.** "Works as before" has to be built: the rc-webapp plan starts by creating the
   "before".
5. **Dineful's rules forbid what the pilot does** ("only shadcn/ui components", "Tailwind CSS only, no CSS modules").
   The Dineful plan records an owner override limited to the pilot route.
6. **Vanguard has no visual regression either.** Its parity checks are computed-style comparisons and `data-slot`
   contracts. The screenshot harness in 02 is new.

## 5. Milestones and the cross-repo order

Every Vanguard milestone ends with the same loop: build once, pack, install the same archive in rc-webapp, run the
rc-webapp gates against a control build. Nothing moves on while a gate is red. Dineful starts when M1 to M4 have
passed that loop.

| # | Milestone | Vanguard plan | rc-webapp | Dineful |
|---|---|---|---|---|
| M0 | Baselines, harness, the tier manifest, and a walking skeleton: the **unchanged** Vanguard packed and installed in both apps | [00](00-baseline.md), [01](01-local-package-pipeline.md), [02](02-performance-harness-and-budgets.md), [05 §1](05-tiers-boundaries-and-css.md) | Create the "before": fresh install, builds, all tests, screenshot baseline. Then install the tarball of the unchanged commit and prove zero difference. | Install the tarball, mount one Button on a test route, record what breaks or leaks. |
| M1 | Lean entries and package hygiene | [03](03-lean-primitives-and-packaging.md) | Loop. **No code change in rc-webapp.** | none |
| M2 | Theme engine and default theme in Vanguard | [04](04-theme-engine.md) | Loop, plus: all 84 partner themes compile to the same bytes. | none |
| M3 | Boundary gate, stylesheet products | [05](05-tiers-boundaries-and-css.md) | Loop. `style.css` hash unchanged. | none |
| M4 | Open contract for the pilot set, extension hooks, `"use client"` | [06](06-open-contract-and-extension.md) | Loop. | none |
| M5 | Dineful pilot | none | none | Theme adapter, parity board, one admin page, bundle and pixel comparison. |
| M6 | Agent surface (can run beside M3 to M5) | [07](07-agent-surface.md) | Skill and MCP refresh. | Skill linked for the pilot. |
| M7 | Libraries: `ddd-clouddrive`, then `ddd-admin-ui` | [08](08-libraries.md) | Customer app loads the shared drive. | Blocks arrive on Vanguard. |

Why M0 installs an unchanged Vanguard first: it proves the harness (a tarball of the same commit must give a
zero-difference app) and shows the integration problems in Dineful before any change is designed around a guess.

Why the tier manifest is in M0: the import-cost cases, the lean entries of M1 and the theme contract of M2 are all
generated from it.

Plans in the consumer repos:

- rc-webapp: `plans/2026-12-14-vanguard-base-library-integration.md`
- Dineful: `agentic-plans/frontend/vanguard-pilot/` (plan set)

## 6. Gates

A milestone is done when all of these are green on the packed archive that the consumers install, not on source.

| Gate | What it proves | Where it runs |
|---|---|---|
| BL-G1 | Vanguard tests: `spec`, `scripts`, `codemods`, `knob-sweep`, the new `lean` project and **all Storybook tests** (2,970 today). No new failure against the control. | Vanguard |
| BL-G2 | Existing release gates run on the exact archive (`PACKAGE_FIXTURE_TGZ=<tarball> agentic-plans/mui-upgrade-gates/package.sh`, in the gate environment of plan 01 §1: Node 22, pinned pnpm, install scripts on), plus: every stylesheet the candidate archive ships has the same sha256 as in the control archive, and both ship the same set (the comparison phase of `pack-local.mjs`). | Vanguard |
| BL-G3 | Size budgets: import cost for compatible and lean entries, stylesheet sizes, package and install footprint. Compatible entries never above the control; lean entries meet the targets each plan states. | Vanguard |
| BL-G4 | Tier boundary gate: violations only shrink. | Vanguard, from M0 in report mode, binding from M3 |
| BL-G5 | rc-webapp builds: customer app, Nexus, widgets, editor bridge, design runtime. Type check on. | rc-webapp |
| BL-G6 | rc-webapp tests: all Vitest specs and **all story tests** (`STORY_TIER=full`). No new failure against the control. | rc-webapp |
| BL-G7 | rc-webapp pixels: every indexed story captured for control and candidate, in three theme setups; same story inventory on both sides; zero changed pixels outside the exclusions frozen from the control. | rc-webapp |
| BL-G8 | rc-webapp bundle: total and per-entry JS and CSS not above the control; no package bundled from two paths. | rc-webapp |
| BL-G9 | Partner themes: the real gulp task produces the same set of files with the same bytes for all 84 themes (M2 onwards). | rc-webapp |
| BL-G10 | Dineful: lint and type check at 0 errors, build passes, no style leak outside the pilot route, parity board and page within the stated pixel tolerance, route bundle within budget. | Dineful |
| BL-G11 | Cross-cutting behaviour of the pilot set (§10): keyboard, screen reader names, right-to-left, built-in strings, forced colours, reduced motion. | Vanguard, from M4 |

## 7. Working rules

- **Branches.** Only the four `-radu` branches. No commit on any other branch. No push and no publish for now
  (BL-O10); commits are local. Consumer commits that pin a tarball are titled `spike(vanguard-base): TEMPORARY tarball install` and
  never leave the `-radu` branches (rc-webapp used the same title on 11 to 13 December).
- **Control and candidate.** Upstream changes pixels and gates by itself (its last 30 commits include spacing
  repairs, a preset rename and paint changes). So every loop builds two archives from the same upstream commit: the
  **control** (`origin/release/5.0` at the merge base) and the **candidate** (this branch). Consumers compare
  candidate with control on the same lockfile. A comparison with an older baseline is not evidence.
- **Staying current.** Merge `origin/release/5.0` into `release/5.0-radu` before every loop. Merge, do not rebase:
  consumer plans record Vanguard commit hashes.
- **Keeping conflicts small.** New work goes into new files and new entries. No reformatting, no folder moves, no
  renames of existing files (BL-O11). Generated files are regenerated after a merge, never merged by hand.
- **Fix in the right repo.** If an rc-webapp gate fails after a Vanguard change, the fix goes into Vanguard, unless
  the plan lists that consumer change explicitly (only the theme caller in M2).
- **One measurement method.** Sizes come from `tools/`. Numbers typed from memory do not go into a plan.
- **One heavy run at a time.** Builds, test suites, installs into a consumer and capture sweeps are started through
  `tools/with-heavy-lock.sh` from every repository and by every lane, because several tests are load-sensitive. The
  wrapper queues the runs and records each in `~/Projects/vanguard-packs/heavy-log.tsv`. The queue
  (`~/Projects/vanguard-packs/.heavy-q`) is the lock. It is released only when no process the run started is alive,
  as far as the wrapper can prove (known limits in its header), so a command run under it must not leave anything
  running: what it leaves gets ten seconds and is then stopped. `VG_PACKS` does not move the lock; a failed `ps` or
  `lsof` keeps it held; a call from inside another call waits until the time limit. The log alone does not prove
  that runs did not overlap.
- **Evidence and rollback.** Each milestone appends to [`PROGRESS.md`](PROGRESS.md): Vanguard commits of control and
  candidate, archive paths and hashes, the consumer lockfile hash, gate results, the numbers. Rolling back is
  installing the previous archive with its lockfile and reverting the paired consumer commit.

## 8. Sign-offs needed from the owner of `release/5.0`

Nothing below is started before the answer is recorded in `PROGRESS.md`. Items 1 and 2 were agreed on 2026-12-15;
items 3 to 6 were answered in the decision inbox on 2026-12-15 (answers in `PROGRESS.md`, "Sign-offs").

1. Layered stylesheets as additional products (BL-O4; touches D3).
2. New exports: the lean tier paths and the capability entries (BL-O1, BL-O7; touches G5's closed export list and
   D22 for `Text`).
3. Packaging changes of plan 03 §7B: versioning, codemods and WordPress as their own packages, peers (BL-O5, BL-O6).
4. The class-name hash (BL-O12).
5. What an omitted preset means (BL-O3).
6. How this branch returns to `release/5.0`: one pull request per milestone, or cherry-picked pieces.

## 9. Risks

| ID | Risk | Mitigation |
|---|---|---|
| BL-R1 | The branch drifts from `release/5.0` faster than it can be merged. | Merge before every loop, additive changes, control and candidate from the same upstream commit, milestone-sized pull requests. |
| BL-R2 | A bundler or a test runner drops the registration that keeps today's paths compatible, and rankingCoach renders untranslated text somewhere. | Every compatible export passes through the registration module (measured: esbuild and Vite keep it; a bare import is dropped by Vite); a fixture proves four bundlers and a module reset on the packed archive (03 §2); the rc-webapp loop proves the app. |
| BL-R3 | The pixel gate passes while the app changed (both sides show an error or a loading state, an old build, the wrong theme), or fails without a change. | Readiness and identity assertions per capture, rebuild keyed to the archive hash, complete inventory on both sides, exclusions frozen from the control (02 §4). |
| BL-R4 | The shipped default theme changes the hostless `default` look. | It ships as its own sheet; pixels are compared with the sheet on and off in both colour schemes; a value that changes paint is left undefined or scoped to a look (04 §3). |
| BL-R5 | Theme engine lift changes one byte in one of 84 themes, or silently drops a theme. | BL-G9 runs the real gulp task and compares the file set as well as the bytes; the lift copies first and modernises later. |
| BL-R6 | Layered CSS loses to a host's unlayered element rules. | Layered sheets are opt-in; rc-webapp stays on `style.css` (BL-O4). |
| BL-R7 | An unreviewed prerelease reaches npm. | Publishing is a manual TeamCity run; this program does not start one and does not push (BL-O10). |
| BL-R8 | Dineful's pilot leaks Vanguard's global rules into the rest of the app. | M0 measures the leak with the unchanged sheet; M3 delivers sheets with no unanchored selector; BL-G10 checks it. |
| BL-R9 | Performance work regresses run-time speed while shrinking bytes. | Run-time benchmarks in 02 run in the same loop as the size budgets. |
| BL-R10 | The lean entries rot because rankingCoach never runs them. | A `lean` Vitest project, lean stories, the entry fixture and the Dineful pilot. |

## 10. Cross-cutting acceptance (BL-G11)

For every component in the pilot set of plan 06, before M4 is called done:

- **Keyboard:** every action reachable; focus visible; overlays trap and return focus, including a menu inside a
  dialog and a select inside a drawer.
- **Screen reader:** role, name and state are exposed; checked with axe in the story and once by a person with a
  real screen reader.
- **Built-in strings** ("Close", "No results.", "Rows per page", accessible labels): every one goes through the
  `translate` capability and has a lean default; a spec lists them.
- **Right-to-left:** the story renders under `dir="rtl"` without overlap or clipped content.
- **Forced colours and reduced motion:** the story stays operable under `forced-colors: active`; motion stops under
  `prefers-reduced-motion`.
- **Platforms:** the pack and install steps run on Linux in CI as well as on macOS; Windows is not supported for
  building the library and that is written down.

## 11. Who does what

Each plan ends with an `Execution` block: lane, what it needs, size, suggested model, risk. The pattern:

- **Harness and measurement scripts:** Sonnet-class agent, reviewed by running them against the recorded baseline.
- **Refactors inside Vanguard (03, 05, 06):** Opus- or Fable-class implementer, one independent review per milestone
  by a different provider (Codex) that is given the diff and the gates, not the conclusions.
- **Theme lift (04):** Opus-class implementer; the byte comparison is the reviewer.
- **Consumer verification (rc-webapp, Dineful):** Sonnet-class runner executing the gate scripts; a person looks at
  every pixel difference that is not zero.
- **Sign-offs and anything that pushes, publishes or deploys:** a person.

Lanes that can run in parallel: 02 beside 01; 04 beside 03 once M0 is done; 07 beside 05 and 06.

## 12. Files in this set

| File | Content |
|---|---|
| [`00-baseline.md`](00-baseline.md) | Numbers measured on `2b683654` and how to reproduce them |
| [`01-local-package-pipeline.md`](01-local-package-pipeline.md) | Build once, pack, install, control and candidate, what must never be pushed |
| [`02-performance-harness-and-budgets.md`](02-performance-harness-and-budgets.md) | Size, duplicate, pixel and run-time measurements; budgets |
| [`03-lean-primitives-and-packaging.md`](03-lean-primitives-and-packaging.md) | Capabilities, compatible and lean entries, Text, Icon, validators, dependencies |
| [`04-theme-engine.md`](04-theme-engine.md) | Sass theme module, contract list, default theme, hostless gates |
| [`05-tiers-boundaries-and-css.md`](05-tiers-boundaries-and-css.md) | Tier manifest, boundary gate, stylesheet products, layers |
| [`06-open-contract-and-extension.md`](06-open-contract-and-extension.md) | Slots, variants, forms, `"use client"`, overlays |
| [`07-agent-surface.md`](07-agent-surface.md) | AGENTS.md, skill, generated docs, MCP, checkers, evaluation |
| [`08-libraries.md`](08-libraries.md) | `ddd-clouddrive` pilot, `ddd-admin-ui` families |
| [`09-fast-track.md`](09-fast-track.md) | In force since 2026-12-19: the five deliverables that close the program, the cheap proof for rankingCoach, what is left out |
| [`classing-03-06.md`](classing-03-06.md) | Every work item of plans 03 to 06 classed as "now" or "parked" under BL-D8 (a proposal until the owner answers), with the inventory it rests on |
| [`PROGRESS.md`](PROGRESS.md) | Status, evidence and review log |
| `baseline/` | Recorded measurements |
| `tools/` | Measurement scripts (not shipped; `agentic-plans/` is outside `files`) |
