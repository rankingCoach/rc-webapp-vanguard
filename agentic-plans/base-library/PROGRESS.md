# Progress

**Local only for now: do not push `release/5.0-radu`, do not start a TeamCity publish.** Owner's instruction of
2026-12-15 (README, BL-O10). Commits are local.

Status words: `not started`, `in progress`, `done`, `blocked (reason)`.

## Fast track (plan `09-fast-track.md`, in force since 2026-12-19; it replaces the milestones below)

| # | Deliverable | Status | Where |
|---|---|---|---|
| F1 | The package can be put into any host | done | Vanguard `7f62cf77` (`'use client'` on 335 forwarders), `eda1983f` (`style.layered.css`), `26d8f6b1` (host theme template); archive `5807ffd8` |
| F2 | Dineful pilot page `/admin/emails/[key]/vanguard` | done, reviewed once, repaired | Dineful `fiscal-by-country-plans-radu`, `9df911b26` to `edc47719e` |
| F3 | Library proof on `ddd-admin-ui` | done, reviewed once, repaired | `ddd-admin-ui` `main-radu`, `52ab293` to `140f824` |
| F4 | Agent surface | done, reviewed once, repaired; accepted by two agent families | Vanguard `e1d3d41d` to `5807ffd8`; `runs/acceptance/` |
| F5 | rankingCoach unchanged | **proof complete; the story-test verdict of the tool stays red and is the owner's to judge** | rc-webapp `feature/vanguard-5-radu`, `960b2f58f2b` to `9932437113d`; `orchestrator/fast-proof/{F1,F2}/` |

Nothing is pushed, published or deployed. Every host installs the archive of `5807ffd8` from a path of this machine.

## Milestones (replaced on 2026-12-19 by the fast track; kept as history)

| # | Milestone | Status | Control | Candidate | Evidence |
|---|---|---|---|---|---|
| M0 | Baselines, harness, tier manifest, walking skeleton | in progress | `2b683654` | `60eba4a5` (BL-G2 green, comparison passed) | See "M0 detail" |
| M1 | Lean entries and package hygiene | not started | | | |
| M2 | Theme engine and default theme | not started | | | |
| M3 | Boundary gate, stylesheet products | not started | | | |
| M4 | Open contract, extension, server components | not started | | | |
| M5 | Dineful pilot | not started | | | |
| M6 | Agent surface | not started | | | |
| M7 | Libraries | not started | | | |

## Where the work stands (first block written 2026-12-17, 07:12; on mains power since 01:02)

**State at 06:59 on 2026-12-19 (newest): the fast track is closed. Every deliverable is committed on its `-radu`
branch, the last archive is installed in the three hosts, and what remains is the owner's to decide.**

- **Lane A1's last task, committed** (`c1e7ebe4` generator and skill, `72730bf7` package gate, `5807ffd8` README and
  AGENTS.md; briefs `A1e-ssr-knobs-scoped-dark.md`, `A1f-acceptance-findings.md`). The skill states the measured
  facts of a Next.js host (what renders on the server, where the provider goes), dark mode on a wrapper, a pending
  pattern for forms that works (`useOptimistic`; `useFormStatus().pending` stays false inside Vanguard's
  `<Form action>`) and how a host supplies the text of validation messages; `docs/theme/knobs.md` lists the 676
  `--vgk-*` knobs. Run by the orchestrator through the lock: eight spec files, 94 tests, all pass
  (`orchestrator/verify-a1e/specs.log`); both of rankingCoach's sheets keep their sha256. From the lane's report, not
  run again: `build-lib` exit 0 with the `dist` JS hashes unchanged, the guard tests failing on the defects put back.
  **Skipped by the lane and not done:** the Button types in the default look, a `Select` bound to a form field,
  notes on the `Menu` compound parts.
- **The last archive, `5807ffd8`** (`~/Projects/vanguard-packs/5807ffd8/`, sha256 `b124e846…ca9b86`, 6,921,078 B
  packed, 25,620,104 B unpacked, 6,192 files, manifest complete; log `orchestrator/pack/5807ffd8.log`). BL-G2 passed
  under Node 22.20.0: `spec` 8,073 of 8,073 in 809 files, `scripts` 530 of 530 in 56 files, `knob-sweep` 50 of 50,
  the fixtures in four configurations. `dist/vanguard.css` and `dist-wordpress/vanguard.css` equal the control's;
  `vite-probe` and `treeshake-probe` within the control's values. Red as intended, no baseline edited: `css-stats`
  (two more sheets) and `package-footprint` (archive +16.00 %, unpacked +29.90 %: `dist` 15,651,744 → 16,726,906 B,
  the layered sheet; `docs` 335,444 → 4,892,824 B; `scripts` 376,095 → 623,931 B; the skill 5,103 → 23,691 B).
  - Against the control `2b683654`, by the file lists: `dist` outside `subpaths` 3,174 files the same and one added
    (`vanguard.layered.css`); `dist/subpaths` 350 the same, 335 changed (the directive line); `dist/types` 1,260
    and `dist-wordpress` 657 the same; `package.json` and `README.md` changed; `docs`, `scripts`, the skill changed
    or added. Nothing removed.
  - Against `74f27c24` (the archive the tests of rankingCoach ran on): `dist` 5,120 and `dist-wordpress` 657 files
    the same, `package.json`, the codemods and the install script the same; changed: `README.md`, `docs` (301
    changed, 4 added), `scripts` (8 changed, 8 added), the skill.
- **F5 on the last archive: side `F2` against control side `C0-2`** (rc-webapp `89fa0ed5b0d`, 06:38 to 06:46; plan
  09 point 4 added first, `8cea8c27`: the same built bytes, so no unit and story tests on this side; files in
  `orchestrator/fast-proof/F2/`). `lock-diff` PASS (the Vanguard entry only). `bundle-diff --require-identical`: 0
  changed logical files, B1 to B5 identical by complete normalised digest, B6 to B9 red on both sides, gate pass.
  `entry-closure-check --check`: pass. The three `tsc` lists equal, no error. Installed `vanguard.css`: the control's
  sha256. Static Storybook, 3,745 files: the sha256 lists differ in 950 hashed names that follow from the entry's
  timestamp name; with those normalised (`orchestrator/storybook-normalised-diff.mjs`, tried on planted
  differences: a changed chunk and a changed key of `project.json` both end "DIFFERENT") one file differs,
  `project.json`, in `generatedAt` only. Side `F1` read again with the same script: the same.
- **Found in that comparison, and repaired in the tool: the duplicate check called two forwarders unresolved.** On
  the candidate sides `F1` and `F2` `dup-check` reported `subpaths/AIAssistant.js` and `subpaths/VideoPlayer.js`
  (the two forwarders rankingCoach bundles) as "Vanguard dist file not in inlined-modules.json": 3 keys the control
  does not have, with every duplicate number equal (93 pairs, 42 packages, 28 confirmed in Vanguard, 139 installed
  in several versions). The tool knew a forwarder as re-export statements only, and since F1 each opens with
  `'use client'`. **This was missed when `F1` was read at 05:09** (the script compared lock, bundle, entries, `tsc`,
  sheet and Storybook, not the duplicates report). Repaired in `abeb5508`: that one directive, as the first
  statement, of a file that still forwards something; self-test 46 of 46, the new case fails on the tool before, four
  new cases stay unresolved. Run again on side `F2`'s inputs with `--check` against the control's report
  (`fast-proof/F2/dup.repaired.log`): 2 forwarders attributed, 0 unresolved, headline, builds and keys equal to the
  control's, "gate: pass, with builds red on both sides".
- **The story tests stay as judged in the block of 05:36** (they ran on `74f27c24`): `test-report-diff` red in both
  modes; one candidate-only failure fails alone, and the control's own static build shows the same 7 cells. Nothing
  was changed to turn it green. Unit tests: the same 9 failures.
- **rc-webapp commits** (`feature/vanguard-5-radu`, held back until the control side was no longer needed):
  `960b2f58f2b` plan §13 (the fast track, its proof, the results of both sides, what was not run); `99379339fc5`
  `side.sh` part limit 7,100 s with its self-test, byte for byte as sides `F1` and `F2` ran them; `ca2fd920305` the
  pin of archive `5807ffd8`, its message carrying the result with the red story verdict (a record of what is
  installed, not a green loop of the plan's §5.6); `9932437113d` worklog. Uncommitted there: the two generated
  `.gitignore` files of `ddd-web link-skills`, as before.
- **The last archive in the other hosts** (`orchestrator/repin-hosts.sh`; after each install every one of the
  archive's 6,192 files is in `node_modules` with the archive's sha256):
  - Dineful `cd0694c07` (pin; `tsc --noEmit` exit 0, pre-commit hooks passed; `next build` and the captures not run
    again) and `edc47719e` (pilot `PROGRESS.md`).
  - `ddd-admin-ui` `140f824` (`runs/ddd-admin-ui/final-5807ffd8/proof/`): build, typecheck, unit tests 767 of 767,
    `test:render` 546 ok, `check-package` rules 1 to 13, the consumer run with the new archive (`next build`, 39
    static pages) and the `./vanguard` browser check (65 ok) exit 0; the contexts screenshot looked at.
  - Vanguard's skill is **not linked** into either host (`vanguard link-skills`, or pnpm's "Agent skills awaiting
    approval"): which skills a repository loads is its owner's choice.
- **Not run, and said so in the reports:** captures and every pixel comparison for the fast track (the bytes are
  the same); the rest of control side `C0-2` (39 of 49 parts); unit and story tests of rankingCoach on the exact
  archive `5807ffd8`; theme builds on sides `F1` and `F2`; rc-webapp's checks with the dev backend (its plan §9);
  the lanes' builds and captures in Dineful and `ddd-admin-ui` before the last archive (the lock's record and the
  screenshots were read instead); the pilot page in a browser window by a person.
- **For the owner** (also in "Found on the way" below): the red story verdict and the racing story in rc-webapp;
  how the archive becomes a published version and how the four branches leave this machine; whether the package
  gets a module type (Node 20) and declares the types its root declarations import (`skipLibCheck: false`); the
  two defects of Dineful's original email screen; the lists of what Vanguard lacks, from the pilot, the library
  proof and the acceptance agents; whether the agent material (about 5.9 MB unpacked) ships in the same package.

**State at 06:03 on 2026-12-19 (history): both acceptance runs pass; the two hosts are repaired after their review;
the last additions to the agent material are in work.**

- **Archive `49c92089`** (the review repairs of the agent material): sha256 `48844857…`, 6,839,317 B packed,
  25,226,603 B unpacked, 6,189 files, manifest complete. BL-G2 passed: `spec` 8,073 of 8,073 in 809 files, `scripts`
  510 of 510 in 54 files, `knob-sweep` 50 of 50, fixtures 176 of 176. Both of rankingCoach's stylesheets equal the
  control's; `vite-probe` and `treeshake-probe` (151 cases each) within the control's values. Red as intended, no
  baseline edited: `css-stats` (two more sheets) and `package-footprint` (archive +14.63 %, unpacked +27.91 %; `docs`
  335,444 → 4,537,674 B, `scripts` 376,095 → 592,024 B). **Against `74f27c24`, by the tool's file lists
  (`files.json`): `dist` 5,120 files and `dist-wordpress` 657 files identical, `package.json` identical; only `docs`
  (301 changed, 3 added), `scripts` (8 changed, 6 added) and the skill differ.** What rankingCoach imports is the same
  bytes, so the proof of the block below carries over to this archive.
- **F4 acceptance: passed by both agent families** on that archive (fixture Vite 6.3.5, React 19.2.0, TypeScript
  5.9.3; briefs `X1-acceptance-claude.md`, `X1-acceptance-codex.md`; folders `~/Projects/vanguard-packs/runs/
  acceptance/{claude,codex}/` with `REPORT.md`, logs, and the orchestrator's captures under `shots/`). Each agent had
  only the installed package and built sign-in, settings and orders. Checked by the orchestrator: both final
  type-check and build logs exit 0, `tsconfig.json` unchanged from the skeleton, no `any` cast or `@ts-ignore` in
  either `src`; `acceptance-shots.mjs` reaches 11 of 11 states on each with 0 page errors, the primary button
  computed as `rgb(15, 118, 110)` with a `10px` radius on both; six screenshots looked at. Type-check runs needed:
  Claude 4 (the first failed), Codex 3 (all passed). **Limit:** both sessions started inside the Vanguard checkout
  (its `AGENTS.md` was in their context); the brief forbade reading the repository and that cannot be proven.
  What the material got wrong or left out, handed to lane A1 (brief `A1f-acceptance-findings.md`): the skill's
  pending pattern for forms does not work (`useFormStatus().pending` stays false; both agents); nothing says how a
  host supplies the text of validation messages (raw keys showed); the button's radius is a literal knob that the
  role tokens do not move (both agents); smaller points on Tabs, Select, Menu and the README's install lines.
- **Found by the orchestrator in the fixture:** with `--skipLibCheck false` the type check fails with 58 errors, all
  inside the package's declarations (log `runs/acceptance/codex/logs/orchestrator-typecheck-strict-lib.log`): they
  import types of packages the archive does not declare (`google` namespace 35, `@react-google-maps/api` 5,
  `react-date-range` 3, `cropperjs` 3, `libphonenumber-js` 2, `compressorjs` 2, `@react-google-maps/
  marker-clusterer` 2, `apexcharts` 2, `video.js`, `rxjs`, `lottie-web`, `@googlemaps/markerclusterer` 1 each). With
  `skipLibCheck: true` (the fixture's and Next.js's default) it passes. Not repaired; lane A1 documents it.
- **F3, review repairs committed in `ddd-admin-ui`** (`59cf100`, `14668ac`, `13bf9af`, `9b12aed`, `0660ee6`; lane
  L1, brief `L1b-review-repairs.md`): all eight findings reproduced and repaired. The lock's record after the last
  file change (05:43:26): build, typecheck, unit tests (767 of 767), `test:render` (546 ok), `check-package`, the
  consumer run and the browser check (65 ok) exit 0; the contexts and page screenshots looked at. The adapters are no
  longer described as a drop-in replacement: the README lists what Vanguard draws differently and every fallback.
- **F2, review repairs committed in Dineful** (`d7ac0483a`, `3165a43d2`, `8b0dbc2c8`, `85f890032`; lane D1, brief
  `D1b-review-repairs.md`): all six findings reproduced in the browser and repaired in the pilot only. Run by the
  orchestrator on the repaired tree: `tsc` exit 0, `check:breadcrumbs` (126 pages), the boundary check (no finding),
  Biome on the pilot files (1 warning, as before); the pre-commit hooks passed on every commit; the build and the 43
  captures (`r6-review`) are the lane's run (the lock's record: exit 0 after the last source change). Two defects
  exist on the original screen too (the `.eml` download goes out without the bearer token: 401; Send test can send
  the previous scenario while the new preview loads): written up in the pilot's `PROGRESS.md` for the owner.
  **The rectangle in the animated background is closed:** the same captures taken with the installed Google Chrome
  instead of Playwright's headless shell (`runs/dineful/pilot/r7-chrome/`) show a continuous background (three
  captures looked at, light and dark); the lane's sentence that it never shows in a viewport capture was wrong and is
  corrected there.
- **Open:** lane A1's last task (A1e and A1f), then the last archive, its file comparison with `74f27c24`, the new
  archive in the hosts, and the rc-webapp commits.

**State at 05:36 on 2026-12-19 (history): the cheap proof for rankingCoach is judged; the library proof and the
review repairs of the agent material are committed; one review of the two hosts returned.**

- **F5, rankingCoach with archive `74f27c24` against control `2b683654`** (rc-webapp `89fa0ed5b0d`, sides `C0-2` and
  `F1`; files in `~/Projects/vanguard-packs/orchestrator/fast-proof/F1/`). Equal by the tools: the lock (changes only
  within the contract), the five green builds B1 to B5 (complete normalised digest identical, 0 changed logical
  files), the entry closure, the three type-check lists, the installed stylesheet, the static Storybook (3,745 files,
  only `generatedAt` differs), the unit tests (11,305 tests, the same 9 failures). **Story tests** (3,841 tests;
  control 18 failures, candidate 22): `test-report-diff` ends **red in both modes, as a diagnostic** (parity names
  every new failure red without running it alone; regression, `tests-regression.log`, re-ran 15 tests alone, 3 runs
  each). What the alone runs give for the five candidate-only failures: `_EmbeddedWidgets` Compact Cells 280,
  Compact Cells 360, Compact Hydration Pending and `_MandatesDrawer` Revoke All Confirm pass alone 3 of 3
  (load-sensitive); `_EmbeddedWidgets` **Compact Hydration Failed fails alone 3 of 3** ("expected 7 to be 8"). The
  orchestrator then opened that story in the kept static Storybook of both sides (`story-cells.mjs`,
  `story-cells.log`): **the control's own build draws 7 cells too** (the SEO Rankings cell is gone once its hydration
  answers 503), the three other compact stories draw 8 on both sides. The story's assertion does not wait, so it races
  with that cell; the control's full run passed it under load. The other red line of the regression run is
  `_EngagementPlannerScheduleStepper` "Back Should Not Trigger Request": a control failure that fails alone with
  varying signatures on both sides. Left as the tool printed them, not re-run: a changed signature under the same id
  (`_AdoPageComposer` "Files Dragged Over The Whole Window", fails alone on the control), two unhandled-error
  signatures that occur once more (2 → 3, 25 → 26), one control failure that passes on the candidate
  (`_GoogleAdsConversionsPanel`). **Reading: no difference that comes from the package was found; the tool's verdict
  stays red and no baseline or rule was changed.** The proof holds for `74f27c24`; the final archive must be shown
  to carry the same `dist` (or the side steps are run again).
- **F4, review repairs committed** (`e00e0cae` link-skills and mcp, `0f08f37d` generator, examples, skill,
  collisions, `5da3db31` package gate, `49c92089` AGENTS.md; lane A1, brief `A1d-review-repairs.md`). Run by the
  orchestrator through the lock: six spec files, 74 tests, all pass; both sheets keep their sha256. A first commit
  that swallowed all 18 files (three messages had failed commitlint's line length) was undone at once with a soft
  reset and made again as four. Plan 07 corrected (the generator and the gate now fail on stale docs; link-skills
  keeps a manifest). Archive of `49c92089` is being packed. Lane A1 has its last task (brief
  `A1e-ssr-knobs-scoped-dark.md`): the server-rendering facts of the probe in the skill, a shipped list of the
  `--vgk-*` knobs, dark mode on a wrapper, three small lines.
- **F3, the library proof, committed in `ddd-admin-ui`** on `main-radu`: `52ab293`, `e1eccd8`, `ac67bb8`, `e6ad5ec`
  (lane L1). Vanguard is an optional peer; a new entry `./vanguard` (bridge, `VanguardButton`, `VanguardSwitch`) and
  `./vanguard.css` map the library's tokens onto Vanguard's roles and knobs; the library is not rewritten. Not run
  again by the orchestrator: the lock's own record shows, after the last file change (05:06:18), build, typecheck,
  unit tests (758 of 758), `test:render` (546 ok), `check-package`, the consumer run (`next build`, 38 static pages)
  and the browser check (44 ok) all exit 0; screenshots looked at (twins match in light and dark; Vanguard's disabled
  switch does not dim and has no size as small as the library's `sm`). A route with Button and Switch gains about
  126 KB gzip of JavaScript and 164 KB gzip of CSS. The dev dependency is the machine-local archive, marked TEMPORARY.
- **Review of F2 and F3 (Codex, one round):** 14 findings (10 blockers, 3 majors, 1 minor), text in
  `reviews/R-F2-F3-result.md`. Verified by the orchestrator: the showcase section is unconditional (it follows the
  library's convention for `./notify-sonner`, so the changelog sentence is what is wrong); with Node 20.18.0 a native
  import of any Vanguard subpath fails (`Unexpected token 'export'`: the package declares no module type), with
  Node 22.14.0 it works. Decisions: the adapters are a proof, not a drop-in replacement (fall back where Vanguard
  loses behaviour, otherwise name the difference); Vanguard's packaging is not changed for Node 20 now (on the list
  below); the two defects the Dineful original shares are repaired in the pilot only if they reproduce, and reported.
  Repairs by the lanes, no second round: briefs `L1b-review-repairs.md` and `D1b-review-repairs.md`.
- **Next:** the acceptance runs (three screens, Claude and Codex) on the archive of `49c92089`; then the last
  archive, the side steps for it, and the rc-webapp commits.

**State at 01:12 on 2026-12-19 (history): the owner changed the direction; the fast track is in force.** In chat,
after the questions of 01:01: the program went a wrong way and must close quickly; Vanguard must be includable in
rankingCoach, Dineful and the `ddd-framework` libraries, and work very well with agentic coding. Recorded as README
BL-D9; the plan is [`09-fast-track.md`](09-fast-track.md) (five deliverables F1 to F5, the cheap proof for
rankingCoach, one full pixel comparison at the end). **The milestone table above is history**: M0 as written is closed
without its remaining runs and none of its gates is reported as passed; M1 to M7 are replaced by F1 to F5. The
orchestrator decides what was asked of the owner: the blank story is accepted on the evidence of its source, no pixel
sweep per step, no signed policy (the final comparison is read both ways). Control side `C0-2` goes on to its end as
the base of the final comparison. Next: lanes for F1 (package) and F4 (agent surface).

*At 02:44: control side `C0-2` paused at 39 of 49 parts.* Part p39 ran from 00:59:29 to 02:44:05 (6,276 s, exit 0,
no heartbeat gap), inside the raised deadline of 7,100 s. During it the builds of lanes A1 and P1 waited in the lock
since 01:27 and 01:44. The orchestrator stopped the launcher when p39's done record existed (TERM to its process
group; nothing of it is left, no ticket of it in the queue). The plan is corrected with it (`09-fast-track.md`, the
proof for rankingCoach, point 3): a pixel comparison is run only where the built bytes differ, and the control is
completed only if a comparison of the whole list is needed. To resume it: `c02-side.sh captures` as before (the 39
complete parts are kept; rc-webapp HEAD must still be `89fa0ed5b0d`). Lanes started at about 01:12: P1 (`'use
client'` on the forwarders, brief `~/Projects/vanguard-packs/orchestrator/briefs/P1a-use-client.md`) and A1 (agent
surface, brief `A1-agent-surface.md` beside it).

*At 02:56: the first two results of the fast track are committed* (Vanguard `release/5.0-radu`, HEAD `dc88aec3`).

- **F1a, `'use client'` (`7f62cf77`, lane P1).** `scripts/build-subpaths.mjs` marks the forwarders that export a
  component or a hook; `scripts/_use-client.spec.ts`. Run by the orchestrator through the lock: `_use-client` and
  `_subpath-exports`, 12 tests in 2 files, all pass. Counted in the built `dist`: 338 forwarders, 335 start with the
  directive, the three without are `OverlayStacking`, `config`, `helpers`; no `export *` is left in a forwarder;
  `dist/vanguard.css` has the control's sha256 (`f7355b1c…`). From the lane's report, not run again: against the
  control archive 4,783 files identical, 139 root forwarders changed by the directive line, 196 `common` forwarders by
  the directive and named exports, the exported names of all 338 forwarders equal (660 names); one more file differs
  in the checkout's build only, `index-apiKeys.js`, from the git-ignored `.env` of this checkout (the archive is
  built in a clean worktree); the `scripts` project 458 tests, 444 pass, 14 skipped.
- **F4, agent surface, first part (`e1d3d41d`, `155192a3`, `83128720`, `afcd425e`, `dc88aec3`, lane A1).** The
  generator writes the skill, `docs/llms.txt`, 323 pages and the MCP data; `vanguard mcp` and `vanguard link-skills`;
  `AGENTS.md`, `CLAUDE.md`; the README without its stale part. Run by the orchestrator: `_agent-docs` and
  `_agent-surface` through the lock, 29 tests in 2 files, all pass; the server driven from the checkout answers
  `initialize`, `tools/list` and the eight tools (204 components, 19 hooks, 99 helpers); the generator run again
  leaves the tracked skill unchanged; `package.json` is untouched. From the lane's report, not run again: a packed
  copy installed with pnpm 12.16.1 into an empty folder serves the eight tools and `link-skills` writes the skill;
  the archive grows by 452,151 B (2,572,290 B unpacked, 2,390,209 B of it the MCP data).
- **Not yet proven:** that Next.js accepts the boundary (Dineful, finding F8), and the rc-webapp side. rc-webapp's
  Vite `onwarn` does not filter `MODULE_LEVEL_DIRECTIVE`: one warning per bundled subpath is expected, the bundle
  bytes should not change; `fast-proof.sh` (orchestrator folder) measures it on the archive.
- **Running:** `pack-local` on `dc88aec3` (candidate, gate with Node 22.20.0), lane P1 on the layered stylesheet
  (brief `P1b-layered-css.md`), lane A1 on the host theme template and four smaller points (`A1c-theme-template.md`).
- Plans 06 §5 and 07 are corrected with what the lanes found.

*At 03:12: the layered stylesheet is committed, the first archive is gated, the rankingCoach proof is running.*

- **F1b, `style.layered.css` (`eda1983f`, lane P1).** `scripts/layer-css.mjs`, `scripts/_layered-css.spec.ts`, the
  export and the build step. Run by the orchestrator through the lock: `_layered-css`, `_subpath-exports`,
  `_exports-closed`, 26 tests in 3 files, all pass (one of them in Chromium: with the layered sheet a host's `html`
  font and an `h3.mb-2` margin are what the host set, with `vanguard.css` they are not). Scanned by the orchestrator
  in the built sheet: no style rule outside a layer; `dist/vanguard.css` keeps `f7355b1c…`; the new sheet is
  1,062,718 B. From the lane's report, not run again: 7,868 rules moved into `vanguard.components`, 7 already
  layered, 4 left out, 2 re-anchored; the `scripts` project 466 tests, 452 pass, 14 skipped; plan 05 §3 corrected
  with it.
- **Archive `dc88aec3`** (F1a and the first part of F4; `pack-local`, gate with Node 22.20.0, install scripts on):
  sha256 `3860efc0…`, 6,423,362 B. **BL-G2 passed on the archive:** `spec` 8,073 of 8,073 in 809 files, `scripts`
  458 of 458 in 48 files, `knob-sweep` 50 of 50, fixtures 176 of 176. Against the control: both stylesheets equal by
  sha256; `css-stats`, `vite-probe` (151 cases) and `treeshake-probe` (151 cases) within the control's values;
  **`package-footprint` is worse than the control and stays red**: archive +7.66 %, unpacked 19,722,856 →
  22,315,966 B (+13.15 %), of which `docs` 335,444 → 2,833,644 B (the MCP data). That growth is the agent material
  of F4, not code a host bundles.
- **A defect of `pack-local`, repaired (`5a64a136`):** it took `pixel-sweep.mjs` for an unregistered measuring tool
  (the tool names `--archive` for its `receipt` subcommand), so the manifest of `dc88aec3` ended "measure failed" and
  not complete, and `side.sh` refused to install the archive (side `F1a`: install blocked, nothing ran).
- **Running:** `orchestrator/chain-pack-proof.sh F1` (started 03:11): `pack-local` on `5a64a136` (F1a, F1b, first
  part of F4), then `fast-proof.sh F1`: the side's steps without captures in rc-webapp and the comparison with
  `C0-2`, tool by tool, into `orchestrator/fast-proof/F1/`. Lanes: A1 (theme template and four points), D1 (Dineful
  pilot, brief `D1-dineful-pilot.md`, on the archive of `dc88aec3`, then `5a64a136`), L1 (`ddd-admin-ui` proof, brief
  `L1-library-proof.md`). Lane P1 has no task.

*At 03:49: the second part of the agent surface is committed; the archive of `74f27c24` is gated and complete; the
rankingCoach side `F1` is running.*

- **The chain of 03:11 was refused and restarted.** `pack-local` refused the clean worktree of `5a64a136` (exit 4):
  its build modified the tracked `skills/vanguard/SKILL.md` (the skill names the exports, and the layered sheet added
  one). `74f27c24` commits the skill as that clean build writes it; the chain was started again at 03:14:30 on
  `74f27c24`. The cause is removed in `73aebb78` (below).
- **Archive `74f27c24`** (F1a, F1b, first part of F4): sha256 `ce118b8e…`, 6,589,349 B packed, 23,392,131 B
  unpacked, 6,180 files; manifest complete. **BL-G2 passed on the archive** (Node 22.20.0, install scripts on):
  `spec` 8,073 of 8,073 in 809 files, `scripts` 466 of 466 in 49 files, `knob-sweep` 50 of 50, fixtures 176 of 176.
  Against the control `2b683654`: `dist/vanguard.css` and `dist-wordpress/vanguard.css` equal by sha256;
  `vite-probe` and `treeshake-probe` (151 cases each) within the control's values. **Two comparisons are red and
  stay red, both intended growth:** `css-stats` (a third sheet, `dist/vanguard.layered.css`, 1,062,718 B, that the
  control does not have) and `package-footprint` (archive +10.44 %, unpacked +18.60 %; `docs` 335,444 →
  2,833,772 B, `dist` 15,651,744 → 16,726,906 B). No baseline was edited.
- **rankingCoach side `F1`** (archive `74f27c24`, rc-webapp HEAD `89fa0ed5b0d`, started 03:29:56), so far: `install`
  and `identity` passed; `builds` B1 to B5 green and B6 to B9 red, the same builds as on the control side `C0-2`;
  `tsc` no type error. `vitest`, the story tests, the static Storybook, bundle, dup and entries are still to run,
  and the comparison with `C0-2` after them. **Nothing is proven about rankingCoach yet.**
- **F1c and F4, second part (`26d8f6b1`, `1e4304e2`, `73aebb78`, `e104d8bb`, lane A1).** The generator writes
  `docs/theme/host-theme.template.css` from the knobs registry and the built sheet (122 role tokens on the switch
  element in `@layer vanguard.config`, each at the default look's value; the tokens to set first; the co-brand
  variables); the skill has a Next.js section from the build's facts (enum members are `undefined` in a server
  component, parts need a client file) and the `.mcp.json` lines; the MCP server answers briefly by default (`full`,
  `limit`, `storyName` for more); the skill is a build output like `docs/` (gitignored, shipped), which also removes
  the cause of the refusal above; the package gate requires the MCP server, its data and the template in the
  archive. Run by the orchestrator through the lock: `_host-theme`, `_agent-surface`, `_agent-docs`,
  `_package-contents`, 47 tests in 4 files, all pass; the server driven from the checkout: Button details 9,955
  characters (18,345 before), examples 4,405 (100,159 before). From the lane's report, not run again: a packed copy
  in a pnpm 12.16.1 consumer (16 replies, `link-skills`, the template byte-identical), a Next.js 16.4.6 fixture, a
  clean-clone `pack-local --check-worktree` with exit 0.
- Plan 07 (the skill is a build output) and plan 04 §9 item 2 (the root font rule holds for the flat sheet only) are
  corrected with it.
- **Running:** the chain (side `F1`, then the comparison into `orchestrator/fast-proof/F1/`); lanes D1 (Dineful
  pilot) and L1 (`ddd-admin-ui` proof). **Next:** the archive of this HEAD for the lanes (it has the theme template),
  after the chain frees rc-webapp.

*At 04:01: first reading of rankingCoach's builds; the two Codex reviews are back and their repairs are with the
lanes.*

- **rankingCoach's built files against the control, first reading** (side `F1` on the archive of `74f27c24`, control
  side `C0-2`; compared by the orchestrator with a script of its own, file by file; the comparison of the harness tool
  runs at the end of the chain): `build` 2,388 files, `build-nexus` 527, `build-widgets` 3,062 and
  `build-editor-bridge` 5 are **byte-identical with the same names**. `app-build` (2,792 files): 2,413 identical; the
  other 379 differ only by the build's timestamp in the entry file's name (`index-1797552106312.bundle.js` on the
  control, `index-1797643850640.bundle.js` on the candidate) and by the hashed names that follow from it; with those
  names normalised, no file differs. The builds that are red on the candidate (B6 to B9) are the ones red on the
  control. One Rollup warning about the directive in one build log (B5, `common/WebsitePreview.js`). `tsc`: no type
  error. `vitest` on the side ended with failures recorded; whether they are the control's nine is read from the
  parity comparison at the end, not assumed.
- **Review R-F1 (package), Codex `gpt-6.3-astra`:** 3 blockers, 3 majors, 4 minors; on "can any of this change what
  rankingCoach receives": checked, nothing found (its own comparison of 338 forwarders and 251 rewritten star exports
  found no mismatch). The blockers are about a new host, not rankingCoach. Verified by the orchestrator: the layered
  sheet styles 119 bare class names of everyday form (`.rating`, `.tooltip`, `.modal-body`, `.uppercase`, …; 199
  distinct leftmost anchors) and declares 44 custom properties on the root (`--0` … `--9`, `--shadow-small`, …), so a
  host that uses one of those names gets Vanguard's declarations; the flat sheet has the same reach. In Dineful and in
  `ddd-admin-ui` the only shared name is the class `uppercase`, with the declaration Tailwind gives it; no shared root
  variable. **Decided: documented, not renamed** (renaming class names changes what rankingCoach renders; it is not
  part of the fast track): the package ships both lists and the skill says what a collision does. The font finding
  (text outside a Vanguard text component inherits the host's font with the layered sheet) is the intended behaviour
  and is to be said plainly. `common/Portal` reads `document` while rendering, so it throws on a server render even
  behind the directive: older than this work; lane P1 measures every entry before anything in `src/` is touched.
- **Review R-F4 (agent surface), Codex `gpt-6.3-astra`:** 8 blockers, 4 majors, 2 minors. The material says things
  that are false for the installed package: 22 of 147 page examples do not type-check under `strict`; required
  inherited props are missing (Menu, Snackbar); union props are flattened (Button's `pressed` needs
  `type={ButtonTypes.muted}`); callback types are printed without `null`/`undefined`; "every public export is in the
  root" is wrong (`Address` is under `./common/Address` only); the default Modal and Select examples need names the
  package does not export; the skill's `ModalRoot` instruction throws without `ModalProvider`; `link-skills` removes
  the whole destination folder. Confirmed by the orchestrator by reading: the `rmSync` of the destination, the skill's
  sentence about `ModalRoot`, the root claim. The others are for the lane to reproduce before it repairs them.
- **Repairs, no second review round:** lane A1 (brief `A1d-review-repairs.md`): each finding reproduced and repaired
  in the generator or the tool, with tests that fail on the defect (every shipped example compiles against the shipped
  declarations; required props; the provider instruction renders; `link-skills` leaves unrelated files; JSON-RPC
  cases), plus the collision lists and the three sentences from R-F1. Lane P1 (brief
  `P1c-ssr-and-sheet-equivalence.md`): a probe of which entries import and render on a server, a browser test that
  compares real components under the two sheets property by property, nothing in `src/` or `dist` changed. Results
  and review texts: `orchestrator/reviews/`.
- **Acceptance (F4) waits for the repairs:** fixture skeleton and briefs are ready (`runs/acceptance/`, briefs
  `X1-acceptance-claude.md` and `X1-acceptance-codex.md`: sign-in, settings, orders; only the installed package as
  source); it would measure known defects if it ran now.
- **Running:** the chain (side `F1`: story tests, static Storybook, bundle, dup, entries, then the comparison);
  `pack-local` on `5718a5c3` for lanes D1 and L1; lanes D1, L1, A1, P1.

*At 05:02: F2, the Dineful pilot page, is committed; rankingCoach's unit tests equal the control's.*

- **F2 (Dineful, lane D1), committed in `~/Personal/Projects/Dineful-radu` on `fiscal-by-country-plans-radu`:**
  `9df911b26` (archive of `74f27c24`), `3f2d0483a` (the layered sheet behind the host's layer statement),
  `2966e3096` (`/admin/emails/[key]/vanguard`, the email template screen built from Vanguard components in Dineful's
  theme), `ea1219c5c` (capture script), `8c0096711` (its plans: progress, plan 04 corrected). Run by the orchestrator
  on the committed tree: `tsc --noEmit` no error; `check:breadcrumbs` passes; Dineful's boundary check has no finding
  with the check unchanged; `next build` exit 0; captures 43 pages, no hydration message, no page error (216 console
  errors are the mocked API's 404s). The pre-commit hooks passed on each commit. Captures looked at (original beside
  pilot, light and dark, 1440 and 390 wide): the same screen in Dineful's colours;
  `~/Projects/vanguard-packs/runs/dineful/pilot/r5-final/`.
  - The lane's server-import probe page proved finding F8 gone (a server page renders a Vanguard `Button`, the build
    passes). It is **not committed**: Dineful's contract keeps Vanguard imports in client files and its boundary check
    enforces that; the orchestrator did not change the check. The page, its screenshot and the build log are kept in
    `runs/dineful/pilot/f8-probe/`.
  - With the flat sheet the original page's Contract heading lost its margin after a client navigation from the
    pilot (F12); with the layered sheet it keeps it. That is the layered sheet doing its job in a real host.
  - **Open:** a lighter or darker rectangle in Dineful's animated background behind the header, in the pilot's
    captures only; no DOM element paints there; cause not found; not checked in a real browser.
  - **What Vanguard lacks, from this page** (each worked around in the pilot; candidates for later component work):
    `Snackbar` drops `title`; `Button` has no link or render prop and takes only a string and `IconNames`; `Alert`
    has no title and no tinted fill; the icon set lacks sun, moon, monitor, copy, x-circle; `Select` ignores a value
    that arrives together with its options; `Chip` hard-codes Roboto; the Popover used as tooltip has no delay prop;
    `IconButton` requires `isActive` and has no label or link.
  - Where the shipped agent material failed the lane (eight points: enum pages without values, no `TabProps`,
    `StatusBadge` status untyped, no API on the snackbar pages, a deprecated first Button example, …): sent to lane A1
    beside the review findings.
- **rankingCoach, tests of side `F1` against `C0-2`** (read by the orchestrator from the two reports; the harness
  tool's comparison follows): `vitest` 11,305 tests on both sides, the same 9 failed, no test with another status.
  Story tests 3,841 on both sides: 17 failed on both; **5 failed on the candidate only** (four of
  `_EmbeddedWidgets.stories.tsx`, "expected 7 to be 8"; `_MandatesDrawer.stories.tsx` "Revoke All Confirm", a modal
  heading not visible) and 1 on the control only (`_GoogleAdsConversionsPanel.stories.tsx` "Design Language Tiles").
  Not judged yet: after the chain, `test-report-diff.mjs --check … --mode parity --runs 3` re-runs each of them alone
  on the candidate install (`orchestrator/rerun-F1.sh`, started detached).

*At 05:09: the cheap proof for rankingCoach on the archive of `74f27c24` is complete except for five story tests.*

- **Side `F1` against control side `C0-2`** (rc-webapp `89fa0ed5b0d` on both; `orchestrator/fast-proof/F1/`), by the
  harness tools:
  - `lock-diff`: PASS, changes only within the contract (the Vanguard entry of the lock file).
  - `bundle-diff --check … --tolerance 0 --require-identical`: 0 changed logical files (maps included); identical
    builds by complete normalised digest: B1 `app-build`, B2 `build-nexus`, B3 `build`, B4 `build-widgets`, B5
    `build-editor-bridge`; not identical: none; B6 to B9 red on both sides with the same failure. Totals on both
    sides: JS 123,923,290 B raw, 32,196,452 B gzip; CSS 4,240,763 B raw, 717,262 B gzip.
  - `entry-closure-check --check`: pass, with the entries of the red builds not checked on either side.
  - The three `tsc` error lists: equal (no error). `vanguard.css` as installed: the same sha256.
  - Static Storybook (`kept/storybook-static`, 3,745 files on each side): the sha256 lists differ by name; compared
    by the orchestrator with the entry's timestamp name (`iframe-<13 digits>.bundle.js`) and the hashed names that
    follow from it normalised, **one file differs: `project.json`, in its `generatedAt` value only**. So the bytes the
    captures are taken from are the control's, and by the plan's point 3 no pixel comparison is owed for this
    archive.
  - `test-report-diff` in the chain was **refused (exit 64)**: the orchestrator's script gave it an `--out` path
    outside rc-webapp's `tmp/runs`. Not a result. Read from the reports instead (block above): unit tests equal;
    story tests differ in six. The re-runs of those alone (3 runs each, the tool's own classification) were started
    again at 05:08 with a valid path; until they end, **F5 is not claimed**.
- **Archive `5718a5c3`** (adds the theme template, the brief MCP answers, the skill as a build output): sha256
  `f8e2a1c0…`, 6,604,299 B packed, 23,448,601 B unpacked, 6,182 files, manifest complete. BL-G2 passed: `spec` 8,073
  of 8,073, `scripts` 479 of 479 in 50 files, `knob-sweep` 50 of 50, fixtures 176 of 176. Both of rankingCoach's
  stylesheets equal the control's; `vite-probe` and `treeshake-probe` within the control's values; `css-stats` (two
  more sheets than the control: the layered sheet and the theme template) and `package-footprint` (archive
  +10.69 %, `docs` 335,444 → 2,851,206 B) red as before, intended.
- **Lane P1, task (c), committed** (`84b86d44`, `8d8c70ce`, `e6ffb34c`, `b8f124ff`); run by the orchestrator through
  the lock: six specs, 25 tests, all pass; both sheets keep their sha256; nothing in `src/` or `dist` changed.
  - Server rendering, measured over `dist` (`scripts/ssr-probe.mjs`, 4 s): all 338 forwarders import without a DOM;
    of 469 components 22 do not render alone with the least props. **Three fail on a server only**
    (`common/Portal`, `common/FileDrop` `FileDropOverlay`, `common/CommentItem`: `document` read while rendering);
    `SvgImage` (a `require` in ES module output) and `GoogleMapsMarker` fail in a DOM too; four are parts that need
    their parent; thirteen need real data. The list is pinned and may only shrink. The repairs are one line each in
    `src/` and are **not made**: they change rankingCoach's built bytes; they are for after the fast track.
  - The two sheets, in Chromium over 16 real components and an open menu, 31 computed properties and the box of
    every element: with the same root font no difference. With another host root font the only differences are text
    a host passes in as plain strings and the boxes that hold it (pinned lists). 35 `!important` declarations on
    selectors without a Vanguard anchor, pinned.
  - Forwarder names: 338 forwarders, 660 run-time names equal the declarations' value names.
- Plans 05 §3 (the host's font, the collision lists) and 06 §5 (no import-time DOM access in the subpaths; where the
  server failures are) corrected with it.
- **Running:** the story-test re-runs on side `F1`; lane A1 (review repairs, its last locked run); lane L1.

**State at 01:01 on 2026-12-19 (history).** **M0 is not done and no M0 gate result counts.** Control side `C0-2`: 38
of 49 parts complete, part p39 running since 00:59:29 on mains power with the part deadline of 7,100 s.

*The launcher of 18:41 never captured and died at 23:43.* The laptop stayed on battery from 17:55 (4 % at 23:25); the
heartbeat's last lines are 23:25:04 and 23:43:39, after which the launcher (pid 5488) was gone with the orchestrator's
session, although it was started with `nohup`. Its ticket stayed in the queue; nothing was captured in between (38
done records before and after, rc-webapp HEAD `89fa0ed5b0d`, the two uncommitted harness files with the sha256 above).
**Started again at 00:59:22, on mains, in a session of its own** (`perl -MPOSIX … setsid`, parent pid 1; log
`c02-side.captures.log`, the two earlier logs are `c02-side.captures.run1.log` and `.run2.log`), so that the end of an
orchestrator session cannot take it down. The lock removed the dead owner's ticket and the new call holds ticket 2.
First numbers of p39: pass 1 at about 1.0 s a capture (yesterday 2.3 s).

*The blank story, read in rc-webapp's source for the owner's answer:* `_AgentCustomerProgressStepper.stories.tsx`
says of `NoSteps` "no steps (an unpurposed conversation) must render nothing at all", and
`AgentCustomerProgressStepper.tsx` returns `null` when `steps` is empty. The single-colour captures are what the story
is written to show. The list is still the owner's to confirm; asked again in chat at 01:01 with the setups and the
judging policy.

**State at 02:01 on 2026-12-18 (history).** **M0 is not done and no M0 gate result counts.** On mains power since
about 00:30.

*Trial3 ended at 01:49: two identical builds do not compare clean.* The same build as control and as candidate, 960
captures, tool `c82416e5`, the whole flow (control in four parts, merge, freeze, four candidate parts, `compare
--diagnostic`). No served-build refusal any more. The freeze passed: 19 exclusions, 105 frozen invalid, 39
load-sensitive, 12 not judged; 93 disagreeing flags (information). The comparison: 925 rows pass (788 same bytes, 81
invalid as frozen, 38 load-sensitive, 12 not judged, 6 inside exclusions) and **35 rows fail, 3.6 %**: 26
`control-drifted`, 5 `differs`, 3 `frozen-invalid-image-changed`, 1 `frozen-invalid-identity-changed`. Report:
`~/Projects/vanguard-packs/pixels/2b683654/work/trial3/compare/report.json`.

*What the 35 rows are* (`orchestrator/noise/trial-rows.mjs` → `trial3-rows.json`: every capture of each row, frozen,
re-measured control, candidate): **22** are on ids whose control verdict is `unstable` (six one-worker captures that
are not equal; the mask or the frozen record made from six does not cover a seventh rendering); **12** have a control
that was stable or load-sensitive at the freeze and is not the frozen one when re-measured during the candidate (in 8
of the 35 rows the three re-measured controls and the three candidate captures are all equal, and none is the frozen
capture); **1** has a
control that repeats (frozen and three re-measurements equal) and a candidate that renders two ways
(`editresellerprojectmodal--last-ordinary-subscription-off@S2`). By part: p04 17, p03 12, p01 4, p02 2; control p04
was captured about seven hours after p01 to p03.

*How much of a control is unstable* (`orchestrator/noise/kinds.mjs`, control verdict kinds): 64 of 960 in trial3
(6.7 %); 419 of the 7,680 captures of side C0's 32 parts (5.5 %): 142 valid with differing images, 108 invalid with
the same image, 95 invalid with differing images, 43 valid in some captures only, 31 valid with the same image and a
differing identity.

*Decision of the orchestrator (2026-12-18): the judging of these rows is the owner's and becomes data.* A candidate
identical to the control fails BL-G7 on 3 to 4 rows in a hundred, so the gate as written cannot be green on the real
list, and which of those rows may pass is not a harness detail. Captures, freeze and lists stay as they are;
`pixel-sweep compare` gets `--policy <reviewed file>` that says how a row on an id unstable on the control and a row
with a drifted control are judged (`exact`, today's behaviour and the default without a policy, or `not-judged` with a
limit in percent of the list). The owner signs the policy; the orchestrator never does. **Until then BL-G7 is judged
without a policy**, and the comparison is run a second time, as a diagnostic, with the proposed policy, so that the
owner sees both. Because nothing captured depends on the policy, his answer needs no new capture. Plan 02 §4 is
corrected with it (`6d906201`).

*Committed at 02:15: `aaec1c0a`* (lane D2; `pixel-sweep.mjs` sha256 `701071b75f86d864…`): `compare --policy`. The
policy file is `pixel-sweep-policy/1` with `reviewed {by, at}`, `unstableOnControl` (`exact` or `not-judged`),
`controlDrift` (`refuse` or `not-judged`) and `notJudgedLimitPercent`, every key required. New passing statuses
`not-judged-unstable` and `not-judged-drift`, each row with what it would have been; above the limit the verdict is
FAIL. A drift on an id that is unstable on the control counts as unstable. Run by the orchestrator through the lock:
`selftest` 233 of 233 (15 cases labelled `policy`); the 15 new cases on the tool of `c82416e5`: 12 fail, the 3 that
pass check behaviour that did not change. Trial3 judged again by the new tool
(`~/Projects/vanguard-packs/orchestrator/policy-check/`): without a policy, the status of all 960 rows and the 26 run
problems are those of trial3's report; with a diagnostic policy (both `not-judged`, limit 10 %, signed "orchestrator,
diagnostic, not the owner") 22 rows are `not-judged-unstable`, 12 `not-judged-drift`, 46 of 960 not judged in all
(4.8 %), no row that passed changes, and **one row still fails**: `editresellerprojectmodal--last-ordinary-
subscription-off@S2`, `differs`, 28 pixels, in attempt 2 of 3, on a control that repeats. Not done: no pass-through
of the policy in rc-webapp's `compare-sides.mjs` (not needed while no policy is signed; the diagnostic comparison
calls the tool directly, and a commit in rc-webapp now would void the running side).

*Started at 02:00: the new control side `C0-2`* (rc-webapp HEAD `89fa0ed5b0d`; the docs of the trial were committed
first, since every commit there voids a side). `~/Projects/vanguard-packs/orchestrator/c02-side.sh pre` runs every
step but the captures (log `c02-side.pre.log`; side C0 needed 54 minutes for them). `c02-side.sh captures` follows
when these steps end (the capture steps bind the tool's sha256, now `701071b7…`): mains only, a heartbeat, a part
during which the machine slept is captured again. Estimate from side C0: 10.7 hours for the 49 parts. **No commit in
rc-webapp until the comparison of the sides.** `html/react/package.json` there stays uncommitted (the pin, plan §5.6).

*`C0-2` at 02:47: every step but the captures has its evidence* (02:00:28 to 02:46:31, on mains, no sleep; `side.sh`
exit 0). Install and identity passed; builds B1 to B5 green, B6 to B9 red as on side C0 (recorded; `bundle`, `dup`
and `entries` are red with them); `tsc` no error; vitest 11,305 tests in 1,435 files, 9 failed in 8 files; story
tests 3,841 in 490 files, 18 failed in 11 files, attempt 1 counts; the control's failures re-run alone and recorded;
static Storybook kept; capture list 11,526 captures in 49 parts. These are the control's own numbers: a gate reads
them only against a candidate. **The captures started at 02:46:50** (`c02-side.sh captures`, log
`c02-side.captures.log`, pid in `c02-side.captures.pid`). If it stopped: the same command resumes it, complete parts
are kept. Its merge will stop at the freeze until the owner's blank list exists (`--blank-control`, added on a
resume; only `captures-merge` runs again).

*`C0-2` at 18:42: 38 of 49 parts complete; part p39 cannot fit the part deadline, which is raised, uncommitted.*
Part p32 was void twice by sleep (08:26 and 12:29, both stopped at the limit) and complete on the third run (14:48
to 15:36, on mains); p33 to p38 followed without a sleep. **Part p39 ran from 17:04:03 without a heartbeat gap (on
mains until 17:55, then on battery with the machine awake; the capture rate did not change) into the limit of
5,400 s (exit 124 at 18:34:07).** Its log: 240 captures of the reputation pages
(`reputationinsights` 129, `reputationdashboard` 81), two four-worker screens of 561 s each, 88 of 240 flagged as
disagreeing, six one-worker passes over the 88 at 9.5 s a capture, 839 s each; the fifth was running. About 6,300 s
in all, so the part can never complete in 5,400 s, and a candidate's p39 is of the same order. The launcher stopped
as written ("exit 1 and no part slept").

*Repair, by the orchestrator, in rc-webapp's working tree:* `side.sh` `LOCK_SECS_PART` 5400 → 7100 with the reason
in a comment, and the expected value in `side-compare-selftest.mjs`. The deadline is there to stop a frozen browser
and stays below the lock's own two hours; it is no tolerance of a gate. Checked through the lock:
`node --test scripts/vanguard-base/side-compare-selftest.mjs` 93 tests, 93 pass; a dry run of `C0-2` shows
`VG_HEAVY_MAX_SEC=7100` for a part. **The two files are not committed** (sha256 `a253592e177f…` and
`aa7c03e6a051…`): a commit in rc-webapp would void the 38 parts, and neither file is a tool a step binds; the side
records them under `harness` and `rcWebapp.harnessChanges`. They are committed with the plan's sentence about the
deadline right after the comparison of the sides, byte for byte. The margin is 13 %: if a part needs more than
7,100 s the remedy is `--pixel-parts` above 48, which means a new control from its first part. The launcher was
started again at 18:41:26 (log `c02-side.captures.log`; the first run's log is `c02-side.captures.run1.log`) and
waits for mains power (on battery since 17:55).

*`C0-2` at 10:00 (history): 31 of 49 parts complete, the run waits for mains power.* Parts p01 to p31 ran from 02:46:52 to
08:26:37 on mains without a sleep (the heartbeat has no gap), each exit 0, 11.0 minutes a part. From 08:40:37 the
laptop was on battery and asleep most of the time; part p32 ran through it into its time limit (exit 124 at
09:57:36) and is void. The launcher saw the sleep, began round 2 at 09:57:38, and `side.sh` holds its place in the
lock until mains power returns; then p32 is captured again and the rest follows. Nothing to restart by hand.

*Open with the owner (asked in chat):* (1) the blank story (below): without his reviewed list the freeze of `C0-2`
refuses, and no candidate can start; (2) one setup or three (three is followed); (3) the judging policy above; (4)
mains power and an open lid during the capture hours.

**State at 20:23 on 2026-12-17 (history).** **M0 is not done and no M0 gate result counts.** The laptop has been on
battery since about 16:31, mostly asleep with the lid closed; nothing of the program runs until it is on mains power.

*Trial3 (two identical builds, 960 captures, tool `c82416e5`) has no comparison yet.* Its control parts p01 to p03
are complete on the second run of p01 (the first slept from 16:41 to 17:07 and is kept under `trial3/refused/`); 128
`fetches` records, none needed a second try. Part p04 ran through the sleeps from 18:14 on and is void (moved aside).
The lane's turn ended and its run with it. **The rest runs from
`~/Projects/vanguard-packs/orchestrator/trial3-rest.sh`** (started detached at 20:14; log `trial3-rest.log` beside
it): control p04 again, merge and freeze, the four candidate parts, `compare`. It starts a run only on mains power
(`VG_HEAVY_MIN_BATT=101`) and captures a part again when a heartbeat shows the machine slept during it. To restart
it: the same command; complete candidate parts are moved aside and captured again, so restart only if it stopped.

*Committed in rc-webapp at 17:52: `0e85360d077`* (lane E4): `compare-sides.mjs` never lists `not-judged` rows as
differences and carries their number and the total into `verdict.json`, `summary.md` and the console, green or
red. Run by the orchestrator through the lock: `side-compare-selftest.mjs` 93 of 93; its two new cases on the scripts
of `0970305dedc`: both fail. Nothing else in the side scripts assumes three list files or a void screen (the lane
read `side.sh`, `pixel-part.sh`, `story-captures.mjs`).

*Rules learned today for a capture run on this laptop.* (1) Closing the lid puts it to sleep whatever is running;
a part that slept completes with exit 0 and hung captures, and `side.sh` keeps a complete part, so the orchestrator
must look for sleeps (`pmset -g log`, or a heartbeat) over every part's time in the heavy log and move a part that
slept aside before the side is resumed. (2) Capture runs start on mains only (`VG_HEAVY_MIN_BATT=101` in the
launcher's environment). (3) A lane's background run dies with the lane's turn: long runs are started by the
orchestrator, detached.

*Next, in this order:* trial3's result; if two identical builds compare without a judged difference, the new control
side (label `C0-2`: every commit in rc-webapp voids a side, and the old `C0` is bound to `c603f6b6a07`), first its
non-capture steps, then captures and merge; then the candidates. Open with the owner: the blank story, one setup or
three (default three).

**State at 16:26 on 2026-12-17 (history; it continues the block of 14:39 below).** **M0 is not done and no M0 gate
result counts.** No side is kept: the next control starts from its first step, after the trial below.

*The trial of 14:39 (trial2, lane F7) ended without a comparison.* Its control of 960 captures froze with the
repaired tool (71 minutes; 100 disagreeing flags, information only; 26 exclusions, 1 identity exemption, 101 frozen
invalid, 50 load-sensitive, 11 not judged; no single-colour capture). Its first candidate part was refused twice in
two tries: the tool's fetch of the served build, made 25 to 30 s after the screen, failed on a connection that
`static-serve.mjs` had closed after 5 s of idleness. On a real candidate nearly every part would have been refused.

*Repaired and committed at 16:23 (`c82416e5`, lane D2; `pixel-sweep.mjs` sha256 `907bc63b3d58e144…`):* a
served-build fetch that throws is tried up to three times on a new connection and every try is recorded; an answer
is never retried. Run by the orchestrator through the lock: `selftest` 218 of 218; the four new cases on the tool of
`24d612a3`: all four fail (two on behaviour: the dropped first connection and the stale connection, three rounds of
three; two only for the missing record). Not run: a real capture with it (trial3 is the first).

*In progress.* Lane F7, trial3 (sent 16:23): the same 960 captures from the start with the tool of `c82416e5`,
control, freeze, candidate, compare. Lane E4 (sent 16:24): `compare-sides.mjs` lists `not-judged` rows as
differences when BL-G7 is red and does not carry their number into the verdict; a small repair with self-test.

*rc-webapp:* plan corrected and committed (`0970305dedc`: the first real control, the fourth list, the moved 5 %
limit, the default that holds while the owner's answer is open). The worklog follows with the trial's result.

*Needed from the owner before a control can freeze:* the whole list has one story with valid single-colour
captures, `agentcustomerprogressstepper--no-steps` in its three setups (counted in the whole-list pass of the
night of 2026-12-16 to 17 and in today's parts); `freeze` refuses until a person has reviewed them. Asked in chat at 16:26.
Still open: one setup or three (the default, three, is followed).

**State at 14:39 on 2026-12-17 (history).** The capture run of side C0 was stopped by the orchestrator at 14:28:57,
after part 32 of 49 (7,680 captures in 6.97 hours, 13.1 minutes a part; the parts stay on disk as a measurement and
are void for any gate: the tool changed). **M0 is not done and no M0 gate result counts.**

*Why it was stopped: a second refusal, measured at 14:16.* Over the 32 parts the two four-worker passes disagree on
662 captures (1,281 flagged, 619 of them put up for confirmation), and the merge refused above 576 for the list of
11,526. The parts left took ever longer (part 31: 26.5 minutes, part 32: 49.2).

*The 32 parts through the committed tool's `freezeLists` (read-only, through the lock, 14:30;
`~/Projects/vanguard-packs/orchestrator/noise/freeze-preview-32.json`):* 137 captures of 65 stories that the control
does not agree with itself on, and the 3 single-colour captures of one story. A kind the first 26 parts did not
show: 5 captures whose image size changes between captures.

*Repair, committed at 14:38:* plan 02 corrected (`386afccb`), then the tool (`24d612a3`, lane D2; `pixel-sweep.mjs`
sha256 `4677d4b95c2e4c00…`). A capture the control disagrees with itself on goes to a fourth frozen list
(`inconsistent-control.json`, nine kinds), is captured and counted on a candidate and reads `not-judged`; no screen
is void by count; the freeze refuses when more than 5 % of the list is not judged; a tool reason in every capture,
a flagged id not re-measured and an unreviewed blank still refuse. Run by the orchestrator through the lock:
`selftest` 214 of 214 (28 cases labelled `inconsistent`); the new cases injected into the tool of `1d70b4a4`: 186 of
201, 15 of the 17 that can run there fail and the 2 that pass are refusals in both versions; the 32 real parts
loaded by a byte-identical copy of the tool that captured them (`146a839c…`) and judged by the new freeze: 137 not
judged (43 partly invalid, 31 invalid with a differing image, 23 required identity, 21 invalid mixed, 14 invalid
identity, 5 size changes), 134 exclusions, 12 identity exemptions, 688 frozen invalid, 311 load-sensitive, and only
the 3 single-colour captures left as refusals. Not run: a capture with the new tool (the trial below is the first).

*In progress (lane F7, sent at 14:39):* a trial of two identical builds, about 960 captures sampled over the whole
list, the kept build of side C0 served as control and as candidate, through control, merge, freeze, candidate and
compare. It must show what the same build compared with itself gives before the control is captured again; the
first trial (60 captures) ended with one `control-drifted` row.

*Then:* the rc-webapp plan and worklog are corrected (a commit there is free while no side is kept), the control is
captured again (about 10.7 hours for three setups at the measured pace, about 3.6 for one: an estimate), then the
candidates. Open with the owner: one setup or three; the list of captures that are not judged, for his sign-off.

**State at 12:31 on 2026-12-17 (history).** The captures of side C0 run again since 10:33 (mains power; 26 of 49
parts complete at 12:18, 11.7 minutes a part since the restart). **This run cannot become the control: the tool's
freeze would refuse it.** It goes on as the measurement of the whole list; M0 is not done and no gate result counts.

*Measured at 12:27, read-only, with the tool's own `freezeLists` on each of the 26 complete parts (6,240 captures;
`~/Projects/vanguard-packs/orchestrator/noise/freeze-preview.mjs` and `.json`).* Besides the three single-colour
captures of one story (for a person's blank list), **121 captures in 54 stories would each make the freeze refuse the
whole control**: 33 valid in some control captures and invalid in others, 31 invalid with an image that differs
between captures, 22 with `/requests/worker` differing between captures, 18 invalid with different classes or
signatures, 14 invalid with a differing identity. No tool reason, no size change. They are rankingCoach stories that
do not render the same way twice (ads parity pages, conversation widgets, charts, the shader background). What the
freeze can describe it does: 63 exclusions (8,894,501 masked pixels), 10 identity exemptions, 559 frozen invalid,
216 load-sensitive.

*The plan was wrong here* (the tool's README and the rc-webapp plan §4.6 let one such capture stop the freeze, and
no remedy is written): on this story set a control of 11,526 captures does not agree with itself everywhere, so it
would never be frozen. *Correction under way (lane D2, started shortly before 12:31; the plan text changes with the tool, in its own
commit):* such a capture becomes an entry of a fourth frozen list, is captured and counted but not judged, and the
report names the number; tool reasons, size changes and unreviewed blanks still stop the freeze. About 1.9 % of the
captures so far. The owner is told, and his sign-off of M0 covers the list; the comparison stays exact.

*Order from here.* (1) The measurement run ends (about 16:45) and `freeze-preview` is run over all 49 parts, so every
kind of refusal on the whole list is known before the next long run. (2) The repaired tool is verified (self-test old
against new; the kept parts loaded by the old tool and judged by the new freeze) and committed. (3) A trial of two
identical builds on a few hundred captures must end without a judged difference. (4) Only then the control is
captured again (the tool change voids every capture; the rc-webapp plan and worklog are corrected first, since a
commit there voids the side as well).

**State at 10:30 on 2026-12-17 (history).** Side C0's
captures were stopped by the orchestrator at 10:24: the laptop has been on battery since 08:37 and was at 17 %
(11 % at 10:29). Parts p01 to p17 of 48 are complete and kept (4,080 captures, 186.1 minutes, 10.9 minutes a part
on average); part p18 was stopped (exit 143) and is captured again on resume; 31 parts and the isolated one are
left, about 5.6 hours. Nothing of the program runs, the lock queue is empty. **M0 is not done and no M0 gate result
counts.** Nothing is committed in rc-webapp since `c603f6b6a07` (a commit there would void the side).

*To resume, on mains power and with PhpStorm not running:* `nohup ~/Projects/vanguard-packs/orchestrator/c0-captures.sh
> ~/Projects/vanguard-packs/orchestrator/c0-captures.log 2>&1 < /dev/null &` (the same `side.sh` command line with
`--steps captures,captures-merge`; complete parts are kept). Not if the owner answers A to either open question
(noise rule; one setup): then the harness changes first and the control is captured again from the start.

*What the 17 complete control parts say about rendering noise (counted by the orchestrator from the kept records;
scripts and outputs in `~/Projects/vanguard-packs/orchestrator/noise/`; the control's own data, not a gate result).*

- Valid captures: 3,803 of 4,080 in pass 1, 3,782 in pass 2.
- The two passes with four workers: 235 captures differ in bytes (5.8 %), 160 of them valid in both passes (3.9 %),
  in 110 stories. Of the 160: median 41 pixels and 4 levels; 61 within 25 pixels and 10 levels, 88 within 100 pixels
  and 16 levels, 120 within 1,000 pixels, 40 above 1,000 pixels (largest 1,281,888).
- Flagged by the screen: 514. 201 were put up for confirmation as "invalid the same way": 179 confirmed by one
  capture, 22 not confirmed. 335 were re-measured six times with one worker (the 313 that disagreed and those 22).
- Of the 335 re-measured: 190 are equal and valid in all six (they differ only under load), 29 equal and invalid,
  25 change validity, 32 are invalid and not equal, and **59 are valid and not equal even with one worker**, in 36
  stories. Of the 59: 25 within 25 pixels and 10 levels, 31 within 100 pixels and 16 levels, 37 within 1,000 pixels,
  22 above 1,000 pixels (9 stories: the agent shader background, a fading chat message, a report at 390 pixels;
  largest 915,102 pixels). 35 show two images among the six, 6 show three, 18 show four or more.

*What this changes.* The noise is not only a few pixels by a few levels: about 1.4 % of the captures are unstable
with one worker and four in ten of those differ over large areas (animation, fading, shaders). A numeric noise rule
of the size proposed to the owner at 06:00 would cover about half of them. The other half needs either the tool's
exact masks plus a class "unstable in the control, not judged", written from the control's own six captures before
any candidate is seen and signed by the owner, or judging by hand. The question to the owner is kept open and is
put again with these numbers.

**State at 07:12 on 2026-12-17 (history; the block above is the current state).** Everything verified is
committed; the working trees of Vanguard and rc-webapp hold no lane file. **M0 is not done and no M0 gate result
counts.** The review loop is over (narrow checks A, B1, B2); repairs are verified by self-tests, old against new.

*Committed since 02:00.* rc-webapp: lane E4's repairs after B2 (`2be20da83fa`, `c08f4e290cf`, plan `6a89a04598e`);
lane F7's (`66f1ee416bf` the Strato rule requires strato.css's own `--p500` to reach `:root` with the design language
in force too, `6c9606b8f03` the capture-list self-test answers the probe's write tracking, `ea555ae5c63` the stated
limit of row 2a.4, `985e12a79b2` the busy table from the whole list); plan `1485fdc701f`, worklog `c603f6b6a07`.
Run by the orchestrator through the lock at 05:52: `pixel-probe-dom-selftest.mjs` 40 of 40 on the probe, 39 of 40
with `PIXEL_PROBE` on the probe of `6a89a04598e` (the losing `--p500` case); `capture-list-selftest.mjs` 77 of 77.
Counted by the orchestrator from the table and from the kept check run: 399 stories listed (242 with indicators
only, 78 with open requests only, 79 with both), 11 unstable; 219 entries with the same setups as the table before,
180 new, 2 gone; the check run has 1,230 captures, 1,211 valid, and its 19 invalid ones are all in the 11 unstable
stories.

*Measured cost of the rc-webapp pixel gate (4 workers, the kept R0 build; rc-webapp plan §4.6).* One screen pass
over the whole list: 151.4 minutes (11,523 captures in four parts; 9,002 valid without any exemption). A real control
part of 240 captures: 624 s (screens 174.9 s and 176.9 s; 19 flagged, 6 confirmed once, 13 re-measured three times
per pass, 272.1 s). **About 9.1 hours for a full control and 5.4 for a full candidate**; the terms that are assumed
(part 24 typical; a candidate flag rate of 4 in 60) are named in the plan. The estimate of 19 and 13 hours is
withdrawn.

*The trial of two identical builds through `compare` ended red, and this blocks every capture.* 60 captures, the
kept R0 build served as control (port 6021) and as candidate (port 6022): 56 same bytes, 3 identity mismatches, 1
drifted control; `compare` exit 1.

1. **The side's own port in the identity: a defect of the pixel tool, repaired and committed at 06:09
   (`c7c51050`, lane D2).** One story in three setups asks for `https://` on its own host and port, and
   `pixel-sweep.mjs` recorded that origin, port included, in `/requests/external`. In the whole-list pass 351
   captures of 117 stories do so: each would have been a false mismatch between a control and a candidate. Now the
   side's own host and port under another scheme are recorded as `<scheme>://<own>`, there and in the request
   strings and page error signatures; that the page asks it stays in the identity. Run by the orchestrator through
   the lock: `selftest` 184 of 184; the six new cases on a copy of the tool of `544226cb` 180 of 184 (the four
   helper cases fail); in a browser, one page served on two ports: on the tool before, `/requests/failed` and
   `/requests/external` differ between the ports, on the repaired tool no compared key differs. The lane read all
   11,523 whole-list records: no other compared field carries the served host or port. Not run: a capture of the
   kept rc-webapp build with the repaired tool. **The tool's sha256 is now `146a839c36016c88…`; every earlier
   capture is void for a gate.**
2. **Rendering noise of stories (not a defect of the tool; an owner decision).** The drifted capture,
   `createpostsetupdialog--design-language-accent-phone@S1`, gave three different images in nine captures of one
   build (both control screens and two candidate attempts one image, the candidate screen a second, one candidate
   attempt and the three re-measured controls a third); they differ in 8 to 15 pixels by 1 to 9 levels of a colour
   channel. Other pairs of runs of the same build, counted from the kept runs: 3 of 240 captures differ between the
   two screens of the real control part, 4 of 240 and 4 of 60 between the whole-list pass and later runs; in the
   eight pairs where both captures are valid the difference is 8 to 21 pixels of 1,024,000 with at most 9 levels.
   The tool compares exactly and a flagged capture whose re-measured control is not the frozen control fails the
   run ("capture a new control", plan 02 §4). A new control does not help: the noise is in the story. On the whole
   list two identical builds are therefore expected to compare red, against the rc-webapp plan's §6 ("zero changed
   pixels outside the exclusions"). **Asked in chat at about 06:00 (`pixeli-zgomot-si-numar-setup-uri` below):** how
   noise is judged, and one setup or three. Rule 5 of the program (no raised tolerance to get a green result) makes
   this the owner's decision; nothing is changed without his word.

*Why no capture starts before the answer.* The pixel tool binds every run to its own bytes (`the tool changed since
this run: capture the part again`; `compare` refuses a candidate captured by another tool version), and `side.sh`
binds every step to rc-webapp's `HEAD`. A change of the tool after a control is captured voids nine hours of
captures; a commit in rc-webapp after a side started makes every step of that side stale. So the harness must be
final first: the port repair, then whatever the owner's answer asks for, then the sides, with nothing committed in
rc-webapp from the first step of C0 to the comparison.

*Side C0 is the first real side through `side.sh`; every step but the captures is recorded with complete evidence
(06:06 to 07:09; rc-webapp `c603f6b6a07`, the archive of `2b683654`).* install and identity passed (lock diff, the
installed package against the archive's manifest); builds: B1 to B5 built, B6 to B9 red as on the published package;
`tsc`: no error in the three programs; Vitest: 11,305 tests, 11,287 passed, 9 failed, 7 skipped, 2 todo, and the 9
fail alone three times of three; story tests: the third attempt counts (the first two were cut by late dependency
discovery after the install), 3,841 tests, 3,817 passed, 24 failed, of which 8 fail alone, 14 pass alone
(load-sensitive), 1 is flaky alone and 1 fails alone with another signature; static Storybook kept with its
receipts; the capture list has 11,526 captures in 49 parts; bundle and entries recorded (red only for B6 to B9);
duplicates: 27,195 bundled modules, 93 duplicate package and build pairs in 42 packages, 28 confirmed Vanguard
duplicates, 0 unresolved, 2 forwarders attributed. These are the control's own records, not gate results.

**The real run found a defect that no self-test had: `dup-check.mjs` refused every real archive** ("the archive's
files manifest [object Object] is missing"). `pack-local.mjs` has always written `archive.filesManifest` as
`{ path, sha256, count }` and the tool read it as a path; the self-test's fixtures had the string. Repaired by lane
F3 and committed (`a11db362`): the object is read and bound (sha256, count, commit and archive of the file), and,
found on C0's data once that worked, a bundled `dist/subpaths/*.js` file that is nothing but re-exports of mapped
files counts as attributed instead of unresolved (it is outside Rollup's graph, so never in `inlined-modules.json`;
with it unresolved no control could be compared against). Run by the orchestrator through the lock: 41 of 41, 24
of 41 with the tool before; `bundle-diff` 35 of 35, `next-adapter` 22 of 22; then C0's `dup` step again through
`side.sh`: recorded. The lane read the other readers of the pack manifest (`verify-install.mjs`, `side.sh`): their
fields have the real shapes.

**Running since 07:10: C0's captures (49 parts, 4 workers) and `captures-merge`, by the plan's default** (three
setups, exact comparison), started detached by `~/Projects/vanguard-packs/orchestrator/c0-captures.sh` (log and pid
beside it; resumable per part with the same command line; about nine hours). This changes what the block above and
the rc-webapp plan's §4.6 say ("no capture starts before the answer"), for two reasons: the program's rule is to
follow the plan's default while a question is open, and the control's two passes over the whole list are the
measurement of rendering noise the owner's decision needs (how many captures differ between two passes of one
build, by how many pixels and levels). If the owner answers B to both questions these captures are the control;
if he answers A to either they are a measurement only and the control is captured again with the changed harness.
The rc-webapp plan's sentence is corrected with the next commit there, which must wait: **from 06:06 until the
comparison of the sides nothing is committed in rc-webapp** (every step of a side is bound to `HEAD`, and
`compare-sides.mjs` refuses sides of different commits or harness files). `html/react/package.json` is pinned to
the control archive, uncommitted (§5.2): PhpStorm stays closed on that checkout. If PhpStorm starts, the next part
is refused (exit 3) and the side resumes later from its parts.

*Order from here.* (1) Done: lane D2's repair (`c7c51050`) and lane F3's (`a11db362`). (2) The owner's
answer; if it is A to either question, the harness change, self-tested and committed, and the control captured
again. (3) Side C0 complete with its captures and frozen lists (a
reviewed blank list from the owner if the control has valid single-colour captures); sides R0 and K0 as candidates
(`--control-side`); `compare-sides.mjs --mode m0`. (4) The candidate with planted differences (waits for
`candidat-plantat-cum-exista`). (5) On the Vanguard side: the control sweep and candidate compare with the final
tool, the M0-final pack with BL-G1, the perf A/A and pair on mains power; the M0 evidence.


**Owner direction of 2026-12-16, given in chat at about 20:45 (README BL-D8); work resumed at 20:48.** Two things.

1. *How the review loop ends.* The owner chose the default written below ("How this loop ends"), with the proposal
   that was parked: finish the current repair round; then one narrow check of exactly the points already found
   (closed or not), no further open review, also for part 2d-b; then **one candidate with planted differences** (a
   changed style, a larger bundle, a failing story, a second copy of a dependency, a slower component) run through
   the whole loop once, to show that each gate turns red; then the M0 gates.
2. *Scope.* "Few modifications in Vanguard for now; the focus is the integration in rankingCoach; the rest is solved
   later; other projects and libraries come afterwards, and what they miss is found then." How this is applied (the
   orchestrator's reading, to be corrected by the owner if wrong):
   - The rc-webapp loop of M0 comes first: R0, C0, K0 and `compare-sides.mjs --mode m0`, with the Vanguard archive
     unchanged. The harness work continues ("you can do the harness too"), ordered by what that loop needs.
   - What only another consumer needs waits. The pixel tool's support for a Next.js server (Dineful) is parked until
     M5; lane D2 does first what blocks rc-webapp (stories mocked through a service worker) and the per-capture rows
     of a broad difference. No Dineful sweep runs before M5; lane F9 stays idle.
   - Before M1 starts, each work item of plans 03 to 06 is classed as "needed for the rc-webapp loop or already
     agreed with the owner of `release/5.0` and additive" or "for other consumers, parked", and the list goes to the
     owner before any of it changes Vanguard's source. No component, style or API is added for a consumer that is
     not there yet.

**State at 02:00 on 2026-12-17 (history; the current state is the block above): everything verified is committed and the working trees of Vanguard and rc-webapp
hold no lane file; the repaired lock script is the live one (swapped at 01:47, step 2 below); the probe repair of
step 1 is committed (rc-webapp `5c07895fc91`). Narrow check B2 is back ("not ready", step 3). Lane E4's repairs
after B2 are committed (rc-webapp `2be20da83fa`, `c08f4e290cf`). Running: lane F7 (the rest of step 1 and three
repairs after B2). The classing of plans 03 to 06 is written and waits for the owner.** The laptop ran
down to 3 % and is on mains power again since 01:02 (power log; 57 % at 01:48). **M0 is not done and no M0 gate
result counts yet.** What is left before the rc-webapp sides can run, in order:

*(The times "01:52" that this block carried in commit `bcfa9bde` were not read from the clock: that commit was made
at 01:49. Times here come from `date` again.)*

1. **On mains power, lane F7** (its thread, or a new lane with `tmp/runs/vanguard-base/step0/R0/f7/v2/NOTE.md`).
   **Done: the probe repair for `adodashboardpage--hub-scroll`** (rc-webapp `5c07895fc91`, plan row `c692bd082f7`).
   The probe logs every write of the two design-language attributes on `<body>` with its call stack; when the last
   write left the state the page shows and the story's own CSF module is on that stack, the state is identity
   (`designLanguageWrittenByStory`, compared across sides) and, with the design language written on, the Strato
   token rule of the design language applies; the setup's own code, an unseen write or no write stays `tool`.
   Reproduced on the p01 record (2 captures, 5 problems: the "other four captures" of the earlier note were
   problems of the same two captures). Run by the orchestrator through the lock: `pixel-probe-dom-selftest.mjs` 38
   of 38 on the repaired probe, 35 of 38 with `PIXEL_PROBE` on the probe before (the two story-wrote cases and
   "the setup writes last"). The lane's check on the kept R0 build (4 pages): `hub-scroll` S1 and S3 valid, the
   writes carry `_AdoDashboardPage.stories-k9wYUGVA.js`. Known limit: a story that writes the attributes from a
   shared component stays `tool` (a refusal, never a hidden difference). **Running since about 01:58, in this
   order:** the trial of a candidate part through `compare` (`v3/trial/run-trial.sh`, never run before); parts p02
   to p04 and the isolated story of the whole-list diagnostic pass (`measure-full.sh`, about 34 minutes a part, on a
   copy of the committed tool `228e9234`, now with the repaired probe); the busy table generated from the whole
   list (`gen-table-v3.mjs`; only `busy-at-rest.data.mjs` may change among the committed scripts while B2 reads
   them); one real 4-worker control part, to replace the cost estimate with a measurement.
2. **The lock swap: done at 01:47 on 2026-12-17**, by lane L2's 13 steps, on a drained machine and before any
   side (`side.sh` hashes the lock script). Before it: no old lock, old queue empty, no `.heavy-q`, no wrapper, no
   process with a run's ticket in its environment; the self-test on the new file `28 cases, 28 passed, 0 failed`
   (191 s, isolated: no trace in the real log); sha256 `5cae5b10f6f5cf22…` before and after the rename. After it:
   `with-heavy-lock.sh "orchestrator: swap check" true` exit 0, its line in `heavy-log.tsv` with status 0, the
   queue empty. With it: rule 4 of `~/Projects/vanguard-packs/lane-rules.md` (and a new report heading "Left
   running"), README §7. Rollback: `git show 46c3fa42:agentic-plans/base-library/tools/with-heavy-lock.sh`, made
   executable and renamed over the live file, on a drained machine. **Found by the swap's own check:** a waiting
   shell of lane F7 (pid 74066, started 23:37 on 2026-12-16, parent gone) was still alive. It waited for the trial
   log to show a result and would then have started parts p02 to p04 and the isolated story under the lock. Its
   condition could not come true: the trial never got its turn (its last log line is a wait at 23:57 and the heavy
   log has no line for it), and the waiter's own command line matched its `pgrep -f run-trial.sh`. Stopped by the
   orchestrator at 01:44 with TERM; nothing ran from it (the heavy log has one whole-list line, p01, 23:24 to 23:57).
3. **Narrow check B2 (Codex), started at 01:58 on 2026-12-17, read-only; report in
   `~/Projects/vanguard-packs/reviews/m0-narrow-b2-codex.md`.** Scope: `side.sh` and `compare-sides.mjs` with the
   pixel step (rc-webapp `c3e0c2cccf5`, `20d8ecfbe72`, self-test `ea057167259`), the capture side (`18511fa3305`,
   `a198e96dd0e`, `77876a79cb1`, the earlier `e0bd1b4e376`, `03190b98cc2`, `76a356f322e`, `baad21acc93`,
   `e7e30fec8c1`, and the probe repair `5c07895fc91`). Points: part 2c findings 7, 8, 18, 19, 20, 21, 28, 29 and the
   side-script parts of 26 and 34; part 2a findings 4, 5, 10, 11, 20, 21 (capture list), 22, and 2c.23 and 2c.24 on
   the rc-webapp probe; for the pixel step, which no review had seen, six questions about a wrong verdict, a
   mixed or lost side, a wrong server and a false red. Narrow, by the rule below; it is the last one.
   **Back at about 02:06: "not ready", 18 of 25 rows closed, 7 not closed** (Reviews, first entry). The
   orchestrator read the named lines for each point before acting. Triage by the rule (repair only what gives a
   wrong verdict, or loses work or evidence, in a real run):

   | Row | What it is | Disposition |
   |---|---|---|
   | 2c.20 | `side.sh` records the archive's `inlined-modules.json` beside the pack as evidence of `dup`; `compare-sides.mjs` refuses evidence outside the side's folders: **every comparison of two archive sides exits 2** | repair, lane E4 (the side keeps its own copy) |
   | 3f | the candidate's list check in `captures-merge` calls `story-captures.mjs --verify` without `--against`; the tool answers "the pass is void": **no candidate side can complete** | repair, lane E4 |
   | 3c | on a resume after a part hit its time limit the part's log is truncated, not set aside: evidence lost | repair, lane E4 |
   | noticed | a control that `freeze` refused for valid single-colour captures cannot be continued with `--blank-control <reviewed list>` on the same label (the list's sha256 is an immutable option): **the captures of the whole control would be taken again** | repair, lane E4 (the list becomes an input of `captures-merge` only) |
   | 2c.23, 3e | with the design language in force (pinned, or written by the story) the probe accepts an S3 capture whose `--p500` loses, against the plan's row "its `--p500` winning the cascade" | repair, lane F7 (the sheet's `--p500` must reach `:root` in the relaxed rule too) |
   | noticed | `capture-list-selftest.mjs` fails since `5c07895fc91` (its mock has no write tracking); the orchestrator had not run it again after the probe change | repair of the mock, lane F7; rule from now on: after a probe change both suites run |
   | 2c.21 | `--redo captures` keeps complete parts whose inputs are unchanged and prints "passed" | known limit, stated in the usage text and in the step's line (E4): no wrong verdict, nothing lost |
   | 2a.4 | a reviewed story without the `test` tag that is absent from the index is not reported | known limit, stated in the header of `story-captures.mjs` (F7): both sides share rc-webapp's source and a candidate's list must equal its control's |

   **Lane E4's repairs are verified and committed at 05:18** (rc-webapp `2be20da83fa` `side.sh` and
   `compare-sides.mjs`, `c08f4e290cf` self-test, plan `6a89a04598e`): 2c.20 (the side copies the map at the identity
   step, bound to the archive by `manifest.inlinedModules.sha256`; both real packs record that sha256 and it equals
   the file beside the pack), 3f (`--against` in the candidate's list check), 3c (a part's earlier log is set aside
   and kept as evidence), the reviewed blank list as an input of `captures-merge` (given on a resume of the same
   label it runs merge, verify, blanks and freeze again and captures no part), and the stated limit of
   `--redo captures`. Run by the orchestrator through the lock: `side-compare-selftest.mjs` 91 of 91 on the working
   tree; 75 of 91 with `VB_SELFTEST_SCRIPTS` on the scripts of `a639a2be462` (the 6 new cases, and 10 earlier ones
   that need a candidate side to complete, which the old `side.sh` cannot do once the stand-in tools refuse a verify
   without `--against`, as the real tool does). Not verified: the real `dup-check.mjs` on the side's copy of a real
   map (first real side), and replacing a blank list after `captures-merge` has passed (binding only, no case).
   **Still running: lane F7** (the busy table, its three items after B2, the real control part); `pixel-probe.mjs`,
   the probe and capture self-tests, `story-captures.mjs` and `busy-at-rest.data.mjs` are modified in the rc-webapp
   working tree until its report is verified and committed.
4. **Sides R0, C0, K0** through `side.sh` with nothing else editing rc-webapp, then `compare-sides.mjs --mode m0`.
   Options a caller must give are in lane E4's row below. **The pixel step needs an owner decision first if its
   measured cost stays near the estimate** (`pixeli-rc-webapp-cost` in the list kept for the inbox).
5. The candidate with planted differences (lane P1's row; waits for `candidat-plantat-cum-exista`), the Vanguard
   control sweep and candidate compare, the M0-final pack with BL-G1, the perf A/A and pair (mains power only), the
   M0 evidence; before M1 the list of work items of plans 03 to 06 by class, to the owner.

§4.6 and the BL-G7 row of §8 of the rc-webapp plan follow the wired pixel step (rc-webapp `8ffaa9e7b5f`); its
worklog is current (`a639a2be462`). Lane F7's probe repair, first started at 00:20, failed at once on the lanes'
five-hour usage limit (reset at 01:40) and changed no file; sent again at about 01:50, it reported at 01:56 and is
committed (step 1). While lane F7 works, `busy-at-rest.data.mjs` in the rc-webapp working tree may be regenerated
and is uncommitted until verified (its note is `tmp/runs/vanguard-base/step0/R0/f7/v2/NOTE.md`): if the machine
stopped, read the note, do not discard the file. **The lanes share a usage limit of five hours**: a lane that is cut
off answers with one line ("You've hit your 5-hour limit") and leaves its work unreported, so its note and the
heavy log are where to look.

**The classing before M1 (owner direction, point 4) is written and waits for the owner:**
[`classing-03-06.md`](classing-03-06.md), shown to him in chat on 2026-12-17 at about 02:04. A read-only lane listed
every work item of plans 03 to 06 (106 rows: what it touches in Vanguard's source, whether it can change what
rankingCoach receives today, which gate proves it, who needs it per the plans, which sign-off covers it); the
orchestrator classed them: 3 exist already or change no source, **9 proposed now** (`03 §7A.a`, and the theme lift
with rankingCoach as its caller: `04 §2.1` to `§2.3`, `§2.5` to `§2.8`, `§8`), 6 parked earlier by sign-off 3,
**88 proposed parked** (lean entries and capabilities, theme contract and default theme, boundary repairs,
stylesheet products, all of plan 06); 37 of the parked rows would edit something rankingCoach already receives.
Three questions for the owner are at the end of part 1 of that file (also in the list kept for the inbox,
`clasare-planuri-03-06`). **Until answered, nothing of plans 03 to 06 changes Vanguard's source**; M1, M3 and M4 are
not started as milestones, and M5 does not start in its written form (it needs parked rows).

*Narrow check A (Codex, read-only, back at 23:08; Reviews, first entry): "ready for gate runs: no".* It checked
exactly the points of parts 2c and 2d-a for the test gate, the perf harness, the lock, the pixel tool and the
Vanguard probe and generator: 26 closed (11 of them with a truthfully stated limit), 13 not closed, nothing found
outside the list. Triage by the rule below ("How this loop ends": repair only what gives a wrong verdict in a real
run through the real commands, or loses work or evidence):

| Point | What is left | Disposition |
|---|---|---|
| lock 11 | an `lsof` status above 1 was ignored once the control row was in the answer | **repaired and committed** (`881d3011`, `48f47d7e`; 28 of 28, the new case fails on `e85a6d28`) |
| pixel 2 | a tool failure on the screen followed by clean one-worker attempts passes and freezes; plan 02 §4 says it never does | **repaired** (`228e9234`): it passes only on clean attempts on both sides, under its own status, counted, never as load-sensitive; plan 02 §4 corrected (`48412233`) |
| pixel 4, 17 | a passing one-worker screen is taken before a missing or failing later attempt | **repaired** (`228e9234`): a missing attempt or one outside the rule refuses the run, a failing one is a difference; the reviewer's two scenarios pass on `0a14cf55` and fail on the repair (run by the orchestrator) |
| pixel, screen rule of `0a14cf55` | the 5 % rule is counted per part, so with about 48 parts it never fires | **repaired by removal on the candidate side** (`228e9234`: every flagged id is re-measured, the count protects no verdict); for a control pair it stays, over the disagreeing flags, per part and over the merged run |
| pixel 22 | fonts keyed by path without query | **repaired** (`228e9234`, a one-key change) |
| pixel 32, 37, worker script of `0a14cf55` | a double fault in teardown; a parameterised data-URL GIF is not frozen (none exists in the three sources); the worker script is fetched once per side and URL | known limits 10 to 12 in the tool's README (`c1854b49`) |
| perf 15 | `glyphsDrawn` accepts a path of one move closed at once (`M0 1Z`) | known limit, in the header of `perf/run.mjs` (`3fa3b4e1`) |
| probe 23, 24, 33 | hostless accepts an unconfirmed theme when the stock owner is off and every token is also set by other CSS; a data-URL background and media inside an iframe count without their pixels; the shim matcher ignores rule order and letter case in values | known limits, in the probe's header (`b1b3e367`); plan 02 §4 corrected for point 23 |

*The rc-webapp pixel gate is too slow as first measured, and that is now the main open problem for the rankingCoach
loop.* Lane F7's first receipted control part (300 of 11,526 captures, served mode, one worker, tool `0a14cf55`)
took 52 minutes: two passes at about 2.6 s a capture, 252 valid and 48 invalid in each (mocked captures: 249 of 288
valid), 56 flagged (48 invalid in the same way in both passes, 8 real differences between the passes), and the
re-measurement of the 56 three times per pass at about 4.7 s each. At that rate one control of the whole list
(3,842 stories × 3 setups) is about 33 hours and a candidate the same order. Invalid by class in the sample: busy
25, changed around the settle 15, activity during the settle 11, never settles 8, uncaught page error 6, requests
open 6, renders nothing 3 (17 stories). Two tasks run on it:

| Lane | Task (sent 22:50 to 23:10) | State |
|---|---|---|
| D2 (Vanguard) | `pixel-sweep.mjs`: captures invalid in the same way in both passes are confirmed by one one-worker attempt instead of three per pass, none when the screen itself ran with one worker; on a candidate only for ids frozen as invalid; a `tool` failure is never confirmed away; the counts are visible. With it the narrow-check points 2, 4, 17 and the screen rule, and the README limits | **done and committed at 23:28** (`228e9234` tool, sha256 `6d7010ef…`; `c1854b49` README; plan 02 §4 with this entry). Run by the orchestrator: self-test 178 of 178; the lane's scenarios on the tool of `0a14cf55` and on this one, rebuilt from both sources: the reviewer's two cases (attempt 3 deleted; one pixel off in retry 2 only) pass there and fail here, a tool error before clean retries was `load-sensitive` there and is `retried-after-tool-failure` and counted here, `verify` of an unfinished candidate with cleared flags exited 0 there and 1 here, a control with 9 same-way invalid captures of 100 was void there and freezes here. Points 2, 4, 17, 22 and the screen rule repaired; 32, 37 and the worker script are README limits 10 to 12. **Breaking: runs made with `0a14cf55` are refused; `verify` of a candidate needs `--against <control run>`; `merge` refuses one-worker and parallel screens mixed.** Told to F7 and E4. Lane's estimate on F7's 300-capture shape: one-worker re-measure captures per control part 336 → 48 after one-worker passes, 96 after a 4-worker screen; whole list about 19 h per control and 11 h per candidate with one-worker passes, so the passes are now what costs: F7's 4- and 8-worker measurement decides |
| F7 (rc-webapp) | (1) a plain static file server inside `pixel-part.sh` for each side's kept folder, and one candidate part through `compare`; (2) the screen with 4 and 8 workers on the same 300 ids against the one-worker pass; (3) why the 17 stories are invalid, one diagnostic pass over the whole list without busy exemption, the busy table regenerated from every story, and the estimated hours per control and candidate | **(1) committed on 2026-12-17 at 00:00** (rc-webapp `18511fa3305` `static-serve.mjs`, `pixel-part.sh`, `static-build.mjs`: control on port 6021, candidate 6022 plus its control on 6021, diagnostic 6023, servers stopped on exit and signals; `a198e96dd0e` `verify --against` for a candidate part; `77876a79cb1` self-test). Run by the orchestrator: `capture-list-selftest.mjs` 77 of 77 (on the scripts before 22 of 77: the server file does not exist there). By the lane on the real tool: a 60-capture control part with 8 workers and a candidate part on two servers. **Not run: a candidate part through `compare`** (prepared: `tmp/runs/vanguard-base/step0/R0/f7/v3/trial/run-trial.sh`, on `228e9234`). **(2) measured** on the 300 ids, tool `0a14cf55`: one worker 2,592 ms a capture; 4 workers 842 ms, 23 ids differ from the one-worker pass only under load (7 with another validity or class); 8 workers 590 ms, 31 ids (12); the two one-worker passes differ in 18. The lane recommends 4 workers: each load flag costs one-worker re-measurements. **(3) one quarter only** (stopped for the battery): `p01-of-04`, 2,880 captures of 960 stories, 4 workers, no exemption: 2,404 valid, 476 invalid (16.5 %); 128 stories invalid in every setup, 69 in some; 91 are invalid only as busy at rest, 57 of them already in the table and **34 never measured** (the table came from 261 candidate stories, not from the whole list). By class: busy 395, activity during the settle 81, renders nothing 57, changed around the settle 47, requests open 46, never settles 11, uncaught page error 9, tool (theme identity) 5. Of the 17 invalid stories of the 300-id sample, 6 are busy only and become valid with measured counts, 11 need a change of the story (never settle, change around the shots, page errors). **Found: `adodashboardpage--hub-scroll` sets the design language itself and the rc-webapp probe reports it as a `tool` problem, which can never be frozen, so this one story would refuse the whole control freeze; the probe needs a repair (a story's own attribute belongs to the identity).** Estimates, not measurements (4 workers, rule of `228e9234`, 12 % load flags assumed): about 19 h per control and 13 h per candidate; the cost is the one-worker re-measurement of flagged captures, not the screen. To continue on mains power: parts p02 to p04 and the isolated story with `measure-full.sh` (command in the lane's report and in `tmp/runs/vanguard-base/step0/R0/f7/v2/NOTE.md`, about 34 minutes a part), then the table from the whole list, then one real 4-worker control part to replace the estimate |
| E4 (rc-webapp) | review 2c finding 21: the pixel step (BL-G7) in `side.sh`, `compare-sides.mjs` and the self-test, from F7's interface (`tmp/runs/vanguard-base/step0/R0/f7/v2/SIDE-INTERFACE.md`) | **done and committed on 2026-12-17 at 00:18** (rc-webapp `c3e0c2cccf5` `side.sh`, `20d8ecfbe72` `compare-sides.mjs`, `ea057167259` self-test). Run by the orchestrator through the lock: 87 of 87 on the working tree, 24 of 87 on the committed scripts before. Tools it ran against: pixel-sweep `228e9234`, dup-check `67e71ae7`, bundle-diff `1688ba3e`. **No real capture ran through it yet.** A side now runs: install, identity, builds, tsc, vitest, stories, the record of failures, the kept static build, the list and its parts, one locked `pixel-part.sh` call per part (each resumes on its own), then for a control merge, verify, blanks, `freeze`, for a candidate `verify --against` per part; then bundle, duplicates, entries. A caller gives `--role control|candidate`, `--loop`, the target, `--base`; a control `--approval first` (or the previous control's lists folder) and optionally `--blank-control <reviewed file>`; a candidate `--control-side <RUN/<control label>>`; both `--pixel-parts <n>` (default 48) and `--pixel-workers <n>` (default 1), recorded, a resume that changes them is refused. `compare-sides.mjs` is green on BL-G7 only for exit 0 with verdict PASS of one `pixel-sweep compare --expect-lists`, and its verdict carries how many captures were not compared because frozen invalid. **Found: `freeze` refuses a control that has a valid single-colour capture missing from the reviewed blank list, so with the default empty list such a control cannot be frozen at all** (it is not frozen as invalid, as this file said in places); a person reviews and signs the list, then `--blank-control`. Not verified: dup-check's exit 2 for a control with unresolved attributions (read in the code only, no fixture); `--approval <previous lists>` only as a dry run |
| Codex (read-only) | **narrow check B1** on what is committed: build tools, entry check and theme capture, lock point 11, the pixel points and the new confirmation rule of `228e9234`. Finding 20 (Next.js adapter) is not checked: that consumer is parked until M5 | **back at 23:43: "not ready"** (Reviews, first entry). Closed: 2d-a 18, 19, 22, 24, 26, 27, lock 11, pixel 4, 17, the screen rule, and the confirmation rule (no false pass found in it; parallel controls merge and freeze). Not closed, with the triage by the rule below: **repair, small** (lanes F3 and F12, sent 23:43): 21, a regression of the repair, a mistyped `--out` that names an input deletes it before the call refuses (`dup-check.mjs`, `build-manifest.mjs`, `entry-closure-check.mjs`); 8, a control whose record has unresolved attributions must not be a comparable baseline (reachable through `side.sh` and `compare-sides.mjs`); 23, the theme capture's recovery misses a run whose name starts with a dot. **Known limits, text only**: 7 (two same-named chunks referenced from one file: their positions are not in the digest), 9 (a registry write is recognised on any receiver), 10 (an error of the stats wrapper under Vite's header is a failed build whose signature names the wrapper), pixel 22 (fonts keyed without the origin, README limit 13), pixel 2 (README corrected: clean attempts that disagree freeze as an unstable capture with its mask, as any other), the 5 % count (a tool failure invalid in both passes counts, by design; plan 02 §4 made precise), README limits 10 and 12 reworded to what the code does. B2 follows for `side.sh`, `compare-sides.mjs` and the capture side when E4 and F7 are committed | **the three repairs and the limit texts are committed at 23:47**, each run by the orchestrator, the new cases on a copy of the committed tools: finding 21 in `entry-closure-check.mjs` (rc-webapp `f2b64b8265b`, 71 of 71, 70 of 71 before), `build-manifest.mjs` (`1ce3e876529`, 30 of 30), `bundle-diff.mjs` (`1688ba3e`, 35 of 35, 34 of 35 before) and `dup-check.mjs` (`67e71ae7`, 34 of 34, 31 of 34 before): an existing `--out` is removed only when it is an earlier output of the same tool, anything else is exit 2 with nothing touched; finding 8 in `dup-check.mjs` (`67e71ae7`): a control record with unresolved attributions is not judged against, exit 2 (the real R0 record has 0 unresolved); finding 23 (`1437c4554a8`, 23 of 23, 22 of 23 before): the theme capture refuses a name that starts with a dot. Known limits in the headers: 7 (`1688ba3e`, `1ce3e876529`), 9 (`f2b64b8265b`), 10 (`feb05e1f1a2`, comments only; `build-all.sh --self-test` not run again). E4 told of the new exit code. **No further review round for these tools.** |
| P1 (new, read-only) | the candidate with planted differences, designed. Files outside the repositories, in `~/Projects/vanguard-packs/planted/m0/`: `m0-planted.patch` (sha256 `83639231…`, 5 files, 25 added lines, every plant marked `PLANTED-M0 <n>`), `EXPECTED.md` (a row per gate of the loop, 15 for Vanguard and 14 for rc-webapp), `NOTES.md` | **done at 23:51; nothing built, every expectation is a prediction.** The orchestrator checked only that the patch applies to an export of `60eba4a5` (`git apply --check` exit 0). Plants: (1) style, a 3 px magenta border on `SegmentBar` (10 of 14,875 Vanguard captures; 7 rc-webapp stories, at most 21 captures); (2) bundle, 64 KiB of incompressible text in `VanguardThemeProvider.tsx` (rc-webapp builds B1 and B3); (3) test, `MobileAppBuildToggle` no longer reports a switch from Dev to Preview (one rc-webapp test, `_MobileAppSettingsPage.spec.tsx:135`, passing on R0; no story, no Vanguard test); (4) duplicate, `LineAlert.tsx` deep-imports `redux-persist/es/createMigrate`, which gets inlined into `dist` while rc-webapp bundles redux-persist itself (no lockfile change); (5) perf, `CheckBox` busy-waits 0.15 ms per render (`mount-checkbox-200`, at least +30 ms on 9.5 ms against a limit of 10.45). Expected red: css-stats, treeshake-probe, vite-probe, the pack comparison, the perf pair, both pixel sweeps; in rc-webapp BL-G5 (builds not identical), BL-G6, BL-G7, BL-G8 and the overall verdict. Expected green: install, lock diff, tsc, BL-G1, BL-G2, BL-G4, entry closure. Least certain: plant 4 may renumber other `dist` files; package-footprint is near its limit (+0.83 % against +1 %); a second perf scenario may turn red; dup-check sees plant 4 only if `inlined-modules.json` lists redux-persist. **`--mode m0` requires identical builds, so a budget gate cannot be shown on its own before an M1 mode exists.** Cost from the heavy-run log: the pack about 59 minutes, the perf pair about 31, plus one more rc-webapp candidate side. How the planted commit may exist is the owner's (`candidat-plantat-cum-exista` below). Found on the way: Vanguard's redux check matches bare imports only, so a redux package inlined into `dist` passes it (to report upstream; plant 4 relies on it) |

*Decision taken by the orchestrator, the owner may change it: how the rc-webapp sides are served for captures.* The
service-worker mocks need a server, and the repository's rule allows one Storybook server per machine. `pixel-part.sh`
serves each side's kept `storybook-static` folder with a plain loopback static file server that it starts and stops
inside its own locked call (two for a candidate part). It is not a Storybook process: the rule is about `storybook
dev`, which costs about half a core and 8 GB each. `storybook.py static` stays the only way the build is made, and the
pixel tool proves every served byte against the kept folder.

**State at 23:02 on 2026-12-16.** The work was paused by the owner from 08:50 to 13:37 (weekly usage limit) and
resumed at 13:38. **Review part 2c (Codex) of the repairs came back at 14:15 with 38 findings, 9 of them blockers
(Reviews, first entry): no M0 gate result counts, and every gate tool is under repair again.** The weekly usage
limit then cut every repair lane except F6 at about 14:45 (F3 at about 15:12); the owner changed the subscription
and all eight were sent back into their own threads at 15:46 with the same tasks. Their files are in the working
trees, uncommitted until the orchestrator has verified them:

| Lane | Files | Task | State |
|---|---|---|---|
| D2 (Vanguard) | `tools/pixel-sweep.mjs`, its README and self-test probe | 2c findings 1 to 4, 13 to 17, 22, 31, 32, 36 to 38 | **done and committed** (`b3f5a5bc` tool, `737221db` README, `66b301b3` self-test probe; self-test 139 of 139; on the earlier tool the lane's cases show 27 defects, run again by the orchestrator; plan 02 `67032398`) **Second task sent at 16:47: a Next.js served root** (below) **Second task, re-scoped by the owner's direction, done and committed** (`0a14cf55` tool, `52eaf0ab` README, plan 02 §4 with this entry): service-worker responses bound to the build under `--base-url`, and a broad difference keeps its rows. Self-test 158 of 158. Run by the orchestrator on the tool of `b3f5a5bc`: the worker page is `served-not-tree`, and 4, 10 and 44 differing captures of 44 give FAIL with 0 rows; on `0a14cf55` the page is valid with its worker bound, an edited worker script and an extra file are refused, `compare` writes 44 rows. No option, field or hook changed; runs captured with `b3f5a5bc` are refused by the new reader. Next.js parked until M5 (known limit 9 in the README). |
| F11 (Vanguard) | `tools/vanguard-pixel-probe.mjs`, `vanguard-captures.mjs`, `vanguard-at-rest.data.mjs`, `_selftest/vanguard-probe.selftest.mjs`, new `_selftest/vanguard-probe.browser-selftest.mjs` | 2c findings 23, 24, 33 and the generator's part of 14, 15, 30; then its side of D2's probe-input contract | resumed 15:46 **Done and committed** (`8952184b` probe and data, `bb46dc01` generator, `51e4c046` self-tests; plan 02 §4 with this entry). Run by the orchestrator: jsdom 87 of 87 (54 of 87 on the probe before), Chromium 16 of 16 (7 of 16 before), the list of 14,875 captures generated and verified on the control build, `verify` exit 0 on the lane's receipted sample (60 captures, two passes, 57 valid, the 3 invalid are listed blanks). The five re-measurement sweeps (diagnostic, one pass each): valid 2,775 / 2,818 / 2,867 / 2,665 / 2,761 of 2,975. The reviewed blank list (177 stories, 547 captures, seven causes) is unsigned; 14 stories (58 captures) stay unlisted and invalid for the owner. The commands of the real five-part control sweep are in the lane's report; about 15 minutes a part with 8 workers plus the one-worker re-measurement. |
| F8 (Vanguard) | `tools/perf/**`, `_selftest/perf.selftest.mjs` | 2c findings 9 to 12, 35 and the perf part of 29, 30 | **done and committed** (`98b68d16`, `4f5b6981`, `f266a42b` self-test 150 of 150, plan 02 `9e7a7fcc`) |
| L2 (Vanguard) | writes `tools/with-heavy-lock.next.sh` and `_selftest/heavy-lock.selftest.sh`; never edits the live script | 2c finding 27; the orchestrator swaps the script in with a rename when the queue is empty | **done and committed** (`8e4947ab` self-test, `842209f4` script; committed script 6 of 16, repaired 16 of 16); **the swap is still to do** |
| F6 (rc-webapp) | `test-report-diff.mjs`, its self-test | 2c findings 5, 6, 25, 26 and the test part of 30, 34 | **done and committed** (rc-webapp `1349b910afb` tool, `9a7f3748625` self-test 61 of 61, `299f2abfd23` plan) |
| E4 (rc-webapp) | `side.sh`, `compare-sides.mjs`, `side-compare-selftest.mjs` | 2c findings 7, 8, 18 to 20, 28, 29 and the comparison part of 30, 34; F6's five interface changes; finding 21 (pixel step) after F7 | **done and committed except finding 21** (rc-webapp `38f4fdf2dd4` `side.sh`, `b8a15c6062b` `compare-sides.mjs`, `ac79c96eab7` self-test 74 of 74, 38 of them fail on the scripts before the repair; plan `e09d7baa804`). BL-G7 is "not judged" until the pixel step speaks schema 2, so no comparison can be green yet: **a new E4 task after F7 reports** **Self-test fixtures for the test gate's second repair committed** (rc-webapp `ce49dda0071`; 74 of 74 against a copy of the committed tools and 74 of 74 against the working tree's format-3 build tools, both run by the orchestrator; it was 15 of 74 before). |
| F3 (Vanguard and rc-webapp) | `tools/{bundle-diff,dup-check,next-adapter}.mjs` and self-tests; rc-webapp `build-all.sh`, `build-manifest.mjs`, `entry-closure-check.mjs`, `vite.stats.config.ts`, `scripts/vanguard-base/theme-build-capture.sh` | review part 1 repairs of the build side; the B8/B9 evidence-folder name | **done and committed** (Vanguard `21a1cb95`, `d06873dc`, plan 02 `44ab030d`; rc-webapp `08d0bc9d84b`, `89bba31f098`, `b82d211c474`, plan `c8507f36fe2`) |
| F7 (rc-webapp) | `story-captures.mjs`, `pixel-probe.mjs`, `busy-at-rest*.mjs`, `static-build.mjs`, `run-isolated.mjs`, two self-tests | capture side adapted to `pixel-sweep/2`; whether 2c findings 23, 24, 33 also hold for the rc-webapp probe | **done and committed** (rc-webapp `e0bd1b4e376` static build with receipt version 2 and a kept folder per side, `03190b98cc2` list, isolated run and the new `pixel-part.sh`, the only capture call site, `76a356f322e` probe and busy measurement, `baad21acc93` busy table of 221 stories with 6 recorded as unstable, `e7e30fec8c1` self-tests). Run by the orchestrator: list self-test 71 of 71, probe self-test in Chromium 32 of 32 (14 of 32 on the probe before). The list has 11,526 captures (3,842 stories, 3 setups). **Third task running** (first block above) |
| F9 (Dineful) | `apps/web/scripts/vanguard-pilot/{routes.json,sweep-setup.mjs,sweep-setup.selftest.mjs}` | sweep setup adapted to `pixel-sweep/2`, control against control (trial), candidate sweep after D2 | **setup done and committed** (Dineful `5c356a215`, self-test 36 of 36, 25 of 36 on the probe before; plans `7f572b0b4`). **No sweep ran on the committed tool: it refuses a `next start` server** (below). Waits for D2's second task |

What the three lanes that reported at 15:49 to 15:53 leave to do (each verified by the orchestrator: self-tests
run again, the reproductions run on a copy of the committed code and on the repair):

- **Perf (F8).** Result schema 3; every schema-2 result is void (`gate-aa2-2b683654.json`,
  `gate-pair2-2b683654-60eba4a5.json`). `--from` is a diagnostic replay (exit 3), `--out` must be a new file,
  `--entry` is gone. The A/A and the pair are run by the orchestrator on the M0-final candidate, on mains power,
  with nothing else running: `with-heavy-lock.sh "perf: A/A <control>" node tools/perf/run.mjs --control <control
  tgz> --candidate <control tgz> --out <new file>`, then the pair with `--aa <that file> --out <new file>`; about 6
  minutes per attempt, up to three attempts. `select-1000/openFirstOptionMs` has a new definition (first visible
  frame) that no full run has measured yet.
- **Build tools (F3).** R0 was built twice with the repaired `build-all.sh` (runs `20261216T114009Z-24795` and
  `20261216T130945Z-9629`, evidence `~/Projects/vanguard-packs/rc-webapp/step0/{R0,R0-repeat}/`). The second
  against the first, run again by the orchestrator: `bundle-diff --check --require-identical` exit 0 (0 changed
  logical files, B1 to B5 identical by complete normalised digest), `dup-check --check` exit 0, `entry-closure-check
  --check` exit 0, each with B6 to B9 (E5, E6, E7, E7s) red on both sides. These R0 builds were made before the
  side scripts' repair; side R0 is still taken again in full through `side.sh`.
- **Heavy-run lock (L2).** **Swapped in at 01:47 on 2026-12-17 (step 2 of "Where the work stands"); what follows
  is the history.** On hold since review part 2d-a (findings 1 to 3): do not swap until L2's second repair
  is committed, and then only when no lane is running at all. As planned before the review:
  `tools/with-heavy-lock.next.sh` replaces `with-heavy-lock.sh` by a rename **only when no
  run holds or waits for the lock and no wrapper is running**, and before R0 is taken again (`side.sh` hashes the
  script into its harness record): `[ ! -e $P/.heavy-lock ] && [ -z "$(ls -A $P/.heavy-queue)" ] && ! pgrep -f
  'with-heavy-lock\.sh'`, then `mv -f with-heavy-lock.next.sh with-heavy-lock.sh`, the self-test on the new file,
  and one commit. With the swap go: rule 4 of `~/Projects/vanguard-packs/lane-rules.md` and README §7 (nothing a
  run started may outlive it, ten seconds of grace; `VG_PACKS` does not move the lock; a failed `ps` keeps the lock
  held). Lanes E4, F7 and F9 were told at 15:57. During its swap experiment the lane broke its own isolation once
  (15:50:59 to 15:51:13): two harmless test calls (`sleep 8`, `sleep 2`) went through the real lock, lines 330 and
  331 of `heavy-log.tsv`, label `swaptest …`; nothing else was affected.
- **Pixel tool (D2).** Breaking for every caller: the 16 rows of "Migration from 5343a9e4" in
  `tools/pixel-sweep.README.md` (build receipts, a complete inventory in the list, probes that declare their inputs,
  exact requests, `freeze --first-approval | --previous-lists`). Sent to F11, F7 and F9 at 16:27; until F11 has
  adapted the Vanguard list and probe, a control or candidate run refuses them. Everything captured with the
  earlier tool is void, the two trial parts included. One measured problem went to F11: under the repaired settle
  rule all 5 sampled stories of the setup `host-directChannelShipped` are not ready, because Inter font files are
  requested during the accepted shots (`~/Projects/vanguard-packs/pixels/2b683654/work/bst2c-settle-20261216-162239`);
  the cause is to be found, the requests are not to be ignored.
- **Side scripts (E4).** A side's evidence is now only immutable copies in its own folders, so installing the
  candidate in the same checkout no longer invalidates the control (finding 20). `compare-sides.mjs` needs
  `--mode m0`. One `side.sh` per checkout; every locked job verifies the live install and the source (untracked
  files included) before and after itself, so **no lane may edit `~/Projects/rc-webapp` while a side runs**: sides
  R0, C0 and K0 start only after F7's and E4's last files are committed. A real trial of the steps install and
  identity ran green (`tmp/runs/vanguard-base/e4-trial/R0-trial2`, snapshot of 6,172 files).
- F3's scripts detect PhpStorm by the executable path (`ps -axo comm=`) because `pgrep -fil phpstorm` also matched
  a process that only named PhpStorm in its arguments and blocked a run. Both stop for a real PhpStorm.

**The closure review runs in two halves.** Part 2d-a (Codex, read-only, 15:59 to 16:17) covered the committed
repairs of the test gate, the perf harness, the build tools of both sides and the heavy-run lock: **27 findings, 10
blockers; 25 of them possible in an honest run; of 26 earlier findings 6 closed, 20 partly closed** (Reviews, first
entry). No tool in its scope may give M0 evidence yet, and **the lock swap is on hold**: the repaired script can
stop a process that does not belong to the run. Second repair round, started at 16:24, one lane per tool, each with a
disposition per finding written by the orchestrator (repair, cheap part only, or known limit):

| Lane | Files | Findings of part 2d-a |
|---|---|---|
| L2 (Vanguard) | `tools/with-heavy-lock.next.sh`, `_selftest/heavy-lock.selftest.sh` | 2 and 3 in full (signal only on positive proof of ownership; start identity independent of time zone; generation-checked recovery), 11 cheap parts, 25; 1 is a known limit; the swap procedure for a drained machine **Done and committed** (`b573401c` self-test, `e85a6d28` script; run by the orchestrator: 17 of 27 on the script of `842209f4`, 27 of 27 on the repair, nothing of the self-test in the real root). The queue of tickets is now the lock (`.heavy-q`); a failed `ps` or `lsof` keeps the lock held and says what a person checks. Finding 1 is a known limit in the header. **Not swapped in yet**: only on a drained machine, and before the sides R0, C0, K0 (`side.sh` hashes the lock script, `compare-sides.mjs` refuses sides recorded with different harness files); the lane's 13-step procedure is in its report. **Narrow check point 11 repaired** (`881d3011` self-test, `48f47d7e` script; 28 of 28, the new case fails on `e85a6d28`). |
| F6 (rc-webapp) | `test-report-diff.mjs`, its self-test | 4, 5 (versions), 6, 12, 13 (limit text), 14 (measure on the real reports first), the child left behind on a signal. **Done and committed** (rc-webapp `2986219b4a4` tool, `5adbf325d05` self-test 115 of 115, 30 of them fail on the tool before; plan `d8026a3024c`). Manifest schema `/3`, record `/4`. Finding 14 is a known limit: on all 10 retained Step 0 reports the derived suite counts equal the reporter's. **`side-compare-selftest.mjs` passes only 15 of 74 against this tool until E4 has updated its fixtures (task sent at 16:37)** |
| F8 (Vanguard) | `tools/perf/**`, `_selftest/perf.selftest.mjs` | 15, 16 (cheap parts), 17 (limit text and one cross-check), 27 (perf part); no live round while on battery. **Done and committed** (`b0805345`, `27a6ddc3` self-test 192 of 192, plan 02 `9a5e2ba7`). An A/A that passes now exits 8, a pair within tolerance 0, a single run 7. Not measured live: the new timing boundaries; the first A/A on mains power shows whether all five style probes change on the control |
| F3 (both) | rc-webapp `build-all.sh`, `build-manifest.mjs`, `vite.stats.config.ts`; Vanguard `bundle-diff.mjs`, `dup-check.mjs`, their self-tests, `_selftest/fixtures.mjs` | 7 (normalisation hides a changed import target), 8, 10, 18, 19, 21, 24, 26, 27 (its parts) **Done and committed** (Vanguard `ec4bd066` bundle-diff with its self-test and fixtures, `4f83af66` dup-check; rc-webapp `5c57e6a6eeb` build manifest and stats config, `9df8e8aca89` `build-all.sh`). Run by the orchestrator: bundle-diff 34 of 34, dup-check 32 of 32, build-manifest 28 of 28, `build-all.sh --self-test` 28 of 28 with real Vite builds. R0 and R0-repeat were built again after the pause (runs `20261216T184935Z-91401` and `20261216T210135Z-54083`); the second against the first with the committed tools: `bundle-diff --require-identical` exit 0 (0 changed logical files, B1 to B5 identical by complete digest), `dup-check --check` exit 0, `entry-closure-check --check` exit 0, each with B6 to B9 red on both sides. Manifest format 3, record format 3, identity method `vg-identity-2`: every earlier manifest and record is void. A harness failure is now `evidence-error`, not a failed build. |
| F12 (both, new) | rc-webapp `entry-closure-check.mjs`, `scripts/vanguard-base/theme-build-capture.sh`; Vanguard `next-adapter.mjs` and its self-test | 9, 19, 21, 24 (entry parts), 20, 22, 23, 26 (theme part) **Theme capture done and committed** (rc-webapp `9e9a4ee5358`; self-test 22 of 22, 4 of 22 on the script before). Next adapter verified (22 of 22, 12 of 22 on the adapter before), committed after F3's Vanguard files, which its self-test reads. Entry check adapted to F3's manifest format 3, committed after F3's `build-manifest.mjs`, which it imports (rc-webapp `2de7846d113`; 70 of 70 run by the orchestrator; the lane reports 21 of 70 on the tool before). Next adapter committed (`37b2caab`). |

**The pixel tool cannot yet sweep Dineful** (measured by lane F9 on the committed tool `b3f5a5bc`, run r6, and
recorded in the Dineful PROGRESS entry F9c). The pilot is served by `next start`, not from a static folder. At start
the tool compares `/` with `<served-root>/index.html`, and Dineful answers `/` with a redirect to a page rendered on
demand: refused, exit 2. During a capture it wants every same-origin 200 to be a tree file at the same path: on
`email-contract@1440-light` there are 51 such responses and none is (45 are byte-equal to `<root>/static/…` served
under `/_next/static/…`, 1 is the document, 5 are answers rendered on demand or given by the probe's own mock).
Third point: a screen is void above 5 % flagged captures, so on the 44-capture list a real leak that reaches more
than 2 captures (modes B and C do, by design) gives "void" with no per-capture result. Lane D2 has the task since
16:47: detect a Next.js dist root from the root and the receipt (never from a caller's option), prove at start that
the server serves this build, map `/_next/static/*` to `<root>/static/*` with the same byte comparison, bind the
responses no file can be through the receipted build and count them per capture, and report a stable broad
difference as FAIL with its captures while void stays for a screen whose own measurement cannot be trusted. Nothing
may get looser for a static root (the Vanguard sweep, the rc-webapp capture side). Until it is committed: no Dineful
control-against-control, no mode A, B or C on the committed tool, and BL-G10.5 has no evidence. F9's trials on a
copy of the earlier tool (control 44 of 44 valid in both passes in four runs, 0 flagged; mode A 4 captures differ by
the pilot's nav leaf; mode B, 4 ids, all differ: both sheets stay after navigation) are trials only.

**How this loop ends** (the default of `review-2c-cat-de-departe`, made precise because the loop does not converge
by itself: part 2c found 38 points, part 2d-a 27 in half the scope). This is the last repair round for these tools.
After it comes a narrow check of exactly the points above (closed or not, and whether the changed lines open a new
fail-open path), not another open audit. What it or a later review finds beyond that is repaired only when it gives
a wrong verdict through `side.sh` and `compare-sides.mjs` as they are really called, or loses work or evidence;
everything else is written under "Known limits" in the tool. Part 2d-b (pixel tool and probe, side scripts with the
pixel step, capture side, Dineful sweep setup) follows the same rule when lanes D2, F11, F7, F9 and E4's last task
are committed. The owner may change this rule; it is in the list kept for the inbox below.

What F6's repair means for everything measured before it: `--gate` needs `--mode parity|regression` (M0 parity,
M1 to M4 regression); run manifests are schema `/2`, records `/3`, verdicts `/2`. Every earlier manifest and record
is void, so the tests run again on R0, C0 and K0.

**The decision inbox cannot be reached since 15:47.** After the subscription change the session runs in another
organization and the artifact answers `403 org_mismatch`. Until the owner says how to go on (told in chat at
15:48): follow the plans' defaults, and keep what should have gone to the inbox in the list below.

| Kept for the inbox | Kind | Text |
|---|---|---|
| `inbox-inaccesibil` | actiune, not blocking | The inbox is owned by the old organization; the owner either reads it from the old account and answers in chat, or asks for a new inbox in the new organization with the 15 open items moved there. |
| `review-2d-nu-converge` (**answered in chat on 2026-12-16, about 20:45: the default, plus the planted-differences candidate**) | decizie, answered | The review loop does not converge by itself: part 2c 38 findings, part 2d-a 27 in half the scope (25 possible in an honest run, by the reviewer's wide definition: faults, sleep, two agents at once). Default followed: one more repair round, then a narrow check of exactly those points, the rest under "Known limits". Alternatives for the owner: (a) keep open reviews until one comes back clean; (b) stop now and run the gates with the limits written down. Proposal, parked until he answers: one candidate with planted differences (a changed style, a larger bundle, a failing story, a second copy of a dependency, a slower component) run through the whole loop once, to show that each gate turns red; cost about one more side run. |
| `laptop-pe-baterie` (again) | actiune, blocking for the perf gate only | On battery since about 16:00 on 2026-12-16 (98 %, about 1 h 14 min left with the lanes running; on mains from 14:11 until then). Told in chat at 16:01. The wrapper starts no heavy run below 15 %; perf gate runs wait for mains power. At 16:47: 52 %, about 43 minutes left. If the machine sleeps, every lane stops where it is; their files stay in the working trees and each lane thread can be sent back to its task. At 16:58: 39 %, about 31 minutes left, nothing running. On mains from 17:05 to about 22:26 (power log). **On battery again since about 22:26: 87 % at 23:14, 81 % at 23:20, about 2 h 30 min left with two lanes running. Told in chat at the next report. No perf gate run until mains power is back; F7's whole-list pass (hours) cannot finish on this charge and resumes from its parts.** At 23:47: 56%, 0:48 left.** **On mains power again since 01:02 on 2026-12-17 (power log: 3 % at that moment; 57 % at 01:48, charging).** |
| `candidat-plantat-cum-exista` (asked in chat 23:33) | decizie, blocks only the planted run | `pack-local.mjs` packs a commit, and the planted differences must never sit in the source of `release/5.0-radu`. Two ways: (a) a local branch `release/5.0-planted-radu` from the candidate commit, in its own worktree, one commit, never merged, never pushed (no tool change; it is a fifth branch, which the program's rule does not list); (b) the patch is a file among the tools and `pack-local.mjs` learns to apply it to its detached worktree and to label the archive as planted (no commit of planted source anywhere; a change to a reviewed tool). Recommended: (a). Until answered: lane P1 prepares the patch and the expectations, nothing is packed. |
| `pixeli-rc-webapp-cost` (told in chat on 2026-12-17, 00:00) | decizie, blocks the rc-webapp sides | The pixel gate of rc-webapp as planned (3,842 stories × 3 setups = 11,526 captures) is estimated at about 19 h per control and 13 h per candidate, on mains power; M0 needs a control and at least two candidate passes, each later milestone one more. The cost is the 16.5 % invalid captures and the captures that differ only under load, each re-measured with one worker. Default followed, no check weakened: first make the measurement cheaper where that is legitimate (the busy table from the whole list, the probe repair for `adodashboardpage--hub-scroll`, a real 4-worker control part), then report the measured cost. For the owner if it stays too high: one setup instead of three, a list limited to stories that render Vanguard components, or a machine that stays on mains power; none of these is taken without his word. |
| `pixeli-zgomot-si-numar-setup-uri` (asked in chat on 2026-12-17, about 06:00; replaces `pixeli-rc-webapp-cost`) | decizie, blocks every capture of the rc-webapp sides | Measured: about 9.1 h per control and 5.4 h per candidate with three setups (11,526 captures). Two identical builds compare red: besides the tool's port defect (in repair), 1 capture of 60 drifted by rendering noise (8 to 15 pixels, 1 to 9 levels), and between two runs of one build 3 of 240, 4 of 240 and 4 of 60 captures differ. Question 1, how noise is judged: (A, proposed) a noise rule signed by the owner, its thresholds (pixel count and channel difference) taken from the control's own two passes and fixed before any real candidate, every row that passes by it counted and shown with its images; (B) the comparison stays exact and the owner judges every red row from the report, at each comparison. Question 2, how many captures: (A, proposed) setup S1 only, every story (3,842 captures, a third of the cost; S2 and S3 once, at the step that touches the themes); (B) three setups as planned, three to four nights for M0 since sides run only with PhpStorm closed. Both A answers need a harness change before the first capture. Until answered: no capture starts; the port repair and side C0's other steps go on. |
| `clasare-planuri-03-06` (shown in chat on 2026-12-17) | decizie, blocks every change to Vanguard's source after M0 | The classing of the 106 work items of plans 03 to 06 under the direction "few modifications in Vanguard now" (`classing-03-06.md`). Questions: (1) `03 §7A.a` (six packages imported instead of inlined; rankingCoach's duplicates shrink) now, as its own loop after M0? Proposed: yes. (2) The theme lift with rankingCoach as its caller (new files only in Vanguard; the 84 themes must compile to the same bytes) now, or parked with the rest of plan 04? Proposed: now; it needs the load path and the deploy order agreed before the caller leaves the branch. (3) Any parked row to do now, or a "now" row to park? Until answered: nothing of plans 03 to 06 changes Vanguard's source; work continues on M0. |
| `lista-blank-rc-webapp` (told in chat on 2026-12-17) | actiune, blocks the first rc-webapp control only if it has such captures | `freeze` refuses a control with a valid single-colour capture that is not in the reviewed blank list (found by lane E4). An agent signs only an empty list, so if the first rc-webapp control has any, the owner reviews the proposal of `blanks` and signs; until then that control cannot be frozen and no candidate can be captured against it. How many there are is known only after the control's captures. |
| `lista-blank-semnata-de-agent` | decizie, not blocking yet (blocks the first real freeze) | The reviewed list of intended blank captures has to be signed at `freeze --first-approval`. In F9's Dineful trials the list was empty (0 single-colour captures proposed) and the lane signed it itself, as an agent. Question for the owner: may an agent sign an empty list, or does he sign every list, empty or not? Default followed: an agent signs only an empty list and says so in the record; a list with entries waits for the owner. |

Open items at the last successful read (13:38, none answered): `review-manifest-tiers`, `mediu-gate-release`,
`builduri-b6-b9-rosii`, `constatari-rc-webapp-r0`, `dineful-scurgeri-stil`, `dineful-gate-g10-formulare`,
`pnpm-agent-skills-vanguard`, `story-teste-sensibile-la-incarcare`, `tema-dineful-referinte-runtime`,
`pixeli-control-excluderi`, `perf-aa-valabilitate`, `story-busy-instabile`, `pixeli-erori-story-imagine`,
`pixeli-blank-at-rest`, `review-2c-cat-de-departe`.

A lane that dies leaves only its files: give them to a new lane with the same task and the review text; do not
discard them. **The Vanguard control sweep is not captured**: a trial with the committed tool ran for two of the
five parts (`~/Projects/vanguard-packs/pixels/2b683654-v2/`, driver `run-parts.sh` beside it); it is evidence that
the tool works at full scale, not a control, because a control is bound to the tool's bytes and the tool changes
again. What the trial measured, 2,975 captures per part, two passes, then three re-measurements of the flagged
captures with one worker:

| Part | Wall time | Valid / invalid / single-colour, both passes | Flagged by the screen | After re-measurement |
|---|---|---|---|---|
| `hostless-classic` | 2,015 s | 2,770 / 205 / 182 | 213 | 8 valid, 205 invalid, 182 single-colour, the same in all six runs |
| `hostless-designLanguage` | 3,076 s | 2,806 / 169 / 146 | 182 | 13 valid, 169 invalid, 146 single-colour in five runs; 12 / 170 / 146 in the first re-measurement of each pass |

Nearly all invalid captures are stories listed in `BLANK_AT_REST` and not yet accepted by a person; F11 compares
the rest with its tables. Capture all five parts once D2's and F11's repairs are committed. Then: `freeze` with a
blank list that accepts nothing (inbox item `pixeli-blank-at-rest` asks the owner to review the list), the
candidate sweep, the perf A/A and pair on mains power, in rc-webapp the pixel step wired into `side.sh` (finding
21), sides R0, C0, K0 and the comparison, one closure review, the M0 evidence. The laptop was on mains power from
14:11 to about 16:00 and is on battery again (98 % at 16:00). What changed since the text below was written at 05:04:

- Lane F11's repair of the Vanguard pixel probe is committed (`07129e36`, `9cff70c2`; self-test 49 of 49). Still to
  write from its report: the corrections of plan 02 §4 and the inbox item `pixeli-blank-at-rest` (review page
  `~/Projects/vanguard-packs/pixels/2b683654/work/f11/blank-review.html`: 177 stories, 547 captures).
- Lanes F3, F7 and F9 were cut by the API usage limit at about 05:55, in the middle of their tasks. Their files are
  in the working trees, **unverified and uncommitted** (resumed at 13:39). Vanguard: `tools/{bundle-diff,dup-check,next-adapter}.mjs`
  and their self-tests (F3). rc-webapp: `build-all.sh`, `build-manifest.mjs`, `entry-closure-check.mjs`,
  `vite.stats.config.ts`, `scripts/vanguard-base/theme-build-capture.sh` (F3); `busy-at-rest.mjs`,
  `busy-at-rest.data.mjs`, `pixel-probe.mjs`, `pixel-probe-dom-selftest.mjs`, `story-captures.mjs`,
  `capture-list-selftest.mjs`, `run-isolated.mjs`, `static-build.mjs` (F7, adaptation to pixel-sweep schema 2, how
  far it got is unknown). Dineful: `apps/web/scripts/vanguard-pilot/{routes.json,sweep-setup.mjs,sweep-setup.selftest.mjs}`
  (F9, the same adaptation). Do not discard them; a new lane verifies each against its task before any commit.
- Next in order: the new Vanguard control sweep with the schema-2 tool (five locked calls, then `merge`, `blanks`,
  `freeze` with an empty reviewed-blank list), F7 and F9, the static build and capture steps wired into `side.sh`,
  review part 2c, sides R0, C0 and K0, then the M0-final candidate.
- Local viewing of the Dineful gallery: `sh ~/Projects/vanguard-packs/runs/dineful/start-view.sh`, then
  `http://127.0.0.1:3203/pilot` (signs the browser in with the stub's fake admin).

Read this first when a session starts. It is replaced, not appended to, each time the state changes.

**M0 is not done.** Done and committed: the baselines, the control archive of `2b683654` with BL-G2 green in the
gate environment and re-measured with the repaired tools, the release comparison, the tier manifest, the tools of
plan 02, the Dineful walking skeleton; in rc-webapp the build side and the test side of R0 and the scripts
`side.sh` and `compare-sides.mjs`, wired to the repaired test gate (`1c4b1eecdc8`, `776f51ac014`, `463adf8c55d`;
self-test 39 cases; two identical sides are green overall; the static-build call site waits for F7). The candidate
archive of `60eba4a5` is gated and compared: BL-G2 green, comparison passed, archive byte-identical to the control.
Review part 1: repairs F1, F2, F4, F5 and the lock committed, F3 in work. Review part 2a (7 blockers): all four
repairs committed (F6 test comparison and probes, F7 capture side, F8 perf, F9 Dineful sweep helpers).

**No result of a tool under repair counts.** Open before M0 can close: the repair F3; the perf gate pairs (mains power only); on the Vanguard candidate BL-G1 and the pixel pass;
in rc-webapp the R0 records again with the repaired test tool, the R0 capture pass, sides C0 and K0 and their
comparison; the repairs after review part 2b (pixel tool: D2 and F11) and a new control sweep; a last review part 2c
(the consumer build tools as repaired, `side.sh` and `compare-sides.mjs` as wired, the capture side after F7, and the
repairs of part 2a).

**Lanes running** (each in its own thread; their work is uncommitted until the orchestrator has verified it; do not
discard it, a lane that dies leaves only these files):

| Lane | Files in the working tree | State at 05:04 | To resume if it dies |
|---|---|---|---|
| F3 (Vanguard and rc-webapp) | `tools/dup-check.mjs`, `bundle-diff.mjs`, `next-adapter.mjs`, `tools/_selftest/{bundle-diff,dup-check,next-adapter}.selftest.mjs`, `_selftest/fixtures.mjs`; rc-webapp `build-all.sh`, `build-manifest.mjs`, `vite.stats.config.ts`, `entry-closure-check.mjs`, `scripts/vanguard-base/theme-build-capture.sh` | review part 1 findings 6, 7, 10 to 12, 17 to 21, 26, 30; it rebuilt R0 twice after the outage; **told after E4 reported of a blocker in its own files**: `build-all.sh` records the folders of B8 and B9 as `EVID:design-runtime…` and `bundle-diff.mjs` and `dup-check.mjs` refuse that name, so `side.sh` cannot produce bundle and duplicate evidence | a new lane with the F3 brief and that finding |
| F7 (rc-webapp), second task | `story-captures.mjs`, `pixel-probe.mjs`, `busy-at-rest*.mjs`, `run-isolated.mjs`, the two self-tests | adapting the rc-webapp capture side to schema 2; taking the two unstable stories out of the busy table through its generator; the commands of a full pass for `side.sh` | a new lane with the contract list in the README of `pixel-sweep.mjs` ("Migration from schema 1") |
| F11 (Vanguard) | `tools/vanguard-pixel-probe.mjs`, `vanguard-captures.mjs` | review part 2b findings 8 and 14: why 641 control captures (207 stories) are blank, a reviewed list of intended blanks, busy and pin exceptions per story | a new lane with the F11 brief |
| F9 (Dineful), third task | `apps/web/scripts/vanguard-pilot/sweep-setup.mjs`, `routes.json`, the self-test | adapting the Dineful probe to schema 2 (`shot: viewport-once`), control against control with the committed tool, then the full candidate sweep in modes A, B and C | a new lane: Dineful `PROGRESS.md` entry of 2026-12-16 (sweep helpers) says what is open |

**Next steps in order:** (1) verify and commit each lane as it reports, one logical step per commit; (2) in this order, because each step changes the next one's interface: the repaired pixel tool is committed
(`5343a9e4`); F7's thread adapts the rc-webapp probe, `--verify --pass` and the isolated
run to it and takes the two unstable stories out of the busy table through its generator; F9's thread adapts the
Dineful probe; then E4's thread wires `side.sh` (static build through `static-build.mjs build --copy
$RUN/<side>/static-build-receipt.json`, the list with `--stories-report`, parts, the isolated list, `--verify --pass`)
and `compare-sides.mjs` (equal receipt source digest on both sides); `side.sh`'s capture steps do not match the
committed `story-captures.mjs` until then; (3) commit F11's probe repair, then capture the Vanguard control again (one locked call per setup, 16 to 20
minutes each: commands in `tools/pixel-sweep.README.md`; `merge`, `blanks`, `freeze`; with no blank accepted by a
person yet, blank captures are frozen as invalid with their image), then start review part 2c; (4) the perf gate is green on `60eba4a5` after its second repair (M0 detail); repeat the A/A and the pair on the
M0-final candidate (`run.mjs --control … --candidate … --aa <A/A result>`, about 6 minutes per attempt, up to three
attempts); nothing else may run, not even a short script of the orchestrator, while a perf call holds the lock; (5) rc-webapp sides, each as resumable locked steps: R0 again
(`side.sh R0 registry`), C0 (`side.sh C0 <control archive> --role control`), K0 on the M0-final candidate, then
`compare-sides.mjs`; the capture pass is 9 parts per pass; (6) pack the M0-final candidate (head of the branch once
the tool commits are in), BL-G1 in its worktree and the pixel pass against the control's frozen lists; (7) the M0
evidence and the Dineful control-against-control sweep after F9.

**Decisions the next session must know:** no M0 gate result counts as green until its tool is repaired and the result
is taken again. The first candidate `61440d08` failed BL-G2 on the manifest and `90b4fb58` was built but never
gated; both folders stay in `~/Projects/vanguard-packs/` as evidence. Run-time benchmarks gate in pair mode only, on
mains power; the tool now refuses to give a verdict otherwise. Baselines of the tier gate and the closure check are
checked against a commit (`--check-against-ref`), first usable from `97fa9d46`. A background command of the
orchestrator is stopped after two hours even while it only waits in the queue: `pack-local.mjs` resumes from its
manifest, so start it again. The heavy-run wrapper starts no new run on battery below 15 %. A server started by a
lane dies when the lane's turn ends, and one the orchestrator starts detached dies when its own turn ends: the
Dineful viewing servers run as a background task of the orchestrator, which lasts at most two hours (pid files in
`~/Projects/vanguard-packs/runs/dineful/`; ports 3299 stub, 3202 `next start`, 3203 proxy); start them again on request.
A lane that ends its turn "waiting" for a background run resumes by itself when the run ends; a message to it starts
a new turn.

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
| Candidate archive of the branch head, gated and compared with the control | done 2026-12-15 | Candidate `60eba4a5`: 62 files differ from `2b683654` (60 under `agentic-plans/base-library`, `src/tiers.json`, `scripts/_tier-boundary.spec.ts`), none of them is packed, and the archive is byte-identical to the control (`cmp`; sha256 `fa47e492…5e771726`, 5,966,614 B, 6,172 files). BL-G2 passes in the gate environment (Node 22.20.0, pnpm 11.5.1, install scripts on): `spec` 8,073 of 8,073 in 809 files, `scripts` 440 of 440 in 46 files, `knob-sweep` 50 of 50, fixtures 176 of 176, fallback audit 0 unexpected. Comparison phase of `pack-local` (the first on a real candidate): both stylesheets equal by sha256, `css-stats`, `package-footprint`, `vite-probe` (151 cases) and `treeshake-probe` (151 cases) within the control's values; `manifest.json` verdict: built, gate passed, measured, comparison passed. Evidence: `~/Projects/vanguard-packs/60eba4a5/` (`manifest.json`, `gate.log`, `measure/`, `comparison/`), run log `~/Projects/vanguard-packs/runs/pack-candidate-60eba4a5.run2.log`. Still owed on this candidate: BL-G1, the pixel pass, the perf pair |
| Release-style build equals published `…release-5-0.2814` | done 2026-12-15 | Yes: two release-style builds have the published archive's sha256 `e951ae5a…132a985b`. The local control differs from it in one place, the `version` field of `package.json`. See "M0: is a local build the published build?" below |
| `vite-probe`, `css-stats`, `package-footprint`, `closure-check`, `lock-diff`, `verify-install`, `dup-check`, `bundle-diff`, `pixel-sweep` | done 2026-12-15 | Committed with baselines on the control archive: `css-stats`, `package-footprint`, `vite-probe`, `closure-check`, and `treeshake-probe` now reads an archive. The four size baselines were re-recorded on 2026-12-15 from the control archive with the repaired tools (151 import-cost cases in integer bytes; the 15 fixed cases equal the 2026-12-14 values in KB; an earlier archive run differed by 0.1 KB in 5 cases, within tolerance, cause not found). Committed: `lock-diff`, `verify-install`, `pixel-sweep` (with `vanguard-captures` and the Vanguard probe), `dup-check` and `bundle-diff` (Rollup adapter; the Next.js adapter is in work). `perf` is its own row |
| `perf` project and baseline | tool repaired twice on 2026-12-16; **gate pair green at the third attempt** (on `60eba4a5`; to repeat on the M0-final candidate) | `tools/perf/` runs 12 scenario names (38 metrics) on an installed archive; 36 metrics have a session spread of at most 10 %, the two `type3` metrics of the Select are informational. The A/A pair of 2026-12-15 ran on battery, against a dev archive with the same dist, under the old rules: it passed while gating `select-1000/type3SyncMs` at 7.1 → 7.8 ms (+9.86 %); the other metrics are within ±3.6 % (largest +3.53 %). That is a retrospective reading, not a gate. A check against the stored baseline two hours later read up to 34.5 % slower on battery: the gate is the pair mode, a stored baseline is a smoke signal. After the repair (`aafcb0c0`, `819f926e`, `415243f3`; self-test 75 expectations) a pair gives a verdict only for the full declared run on mains power; a smoke pair on battery installed, verified and measured both archives and ended "not a gate verdict" (exit 3). Gate pairs on mains power, 2026-12-16 (log `~/Projects/vanguard-packs/runs/perf-gate-pairs-20261216.log`, results `.work/perf/logs/gate-*.json`): the **A/A pair** of `2b683654` (03:29 to 03:37) **passed** in one attempt, every paired round within, largest increase among gated metrics +4.82 % (`mount-checkbox-200/actualMs`, 8.3 → 8.7 ms). The **pair control `2b683654` against candidate `60eba4a5`** (03:44 to 03:50) **failed**: `modal-20/openToDialogMs` 18.5 → 22.1 ms (+19.46 %), `modal-20/cyclesActualMs` and `select-1000/openActualMs` slower too, four `datatable` metrics outside the limit in rounds 2 and 3. The two archives are byte-identical, so this says nothing about the candidate and everything about the harness: the difference is by side, not by time (control about 18 ms, candidate about 22 ms in rounds 2 and 3, in either session order), with a lower machine load than during the A/A. The cause could not be proven: installed trees, caches, file order and project state were ruled out (24,011 files hashed; 6 differ, all of them paths and caches); the per-sample data shows only the tails of the two back-to-back control sessions fast (three scenario files, 13 to 18 % below the run median), so the most likely cause is a stretch of the machine that fell on one side. Repair (`668aa5e3`, `0d126998`; self-test 94 expectations): each scenario file is its own run and the sides alternate file by file, both projects fresh, an A/A reference required, identical bytes that differ reported as a harness difference (the stored failed pair judged again: exit 6), load recorded per file. **After the repair** (04:06 to 04:47, mains power): the A/A of `2b683654` passed at the second attempt (first inconclusive; largest increase among gated metrics in the final attempt +3.90 %), and the pair `2b683654` against `60eba4a5` passed at the third attempt (two inconclusive; final attempt: `modal-20/openToDialogMs` 22.2 → 22.5 ms, largest increase +5.00 %; pooled over all attempts within). Results `.work/perf/logs/gate-aa2-2b683654.json`, `gate-pair2-2b683654-60eba4a5.json`. Three of five attempts were inconclusive: other agents' processes ran outside the lock at up to 407 % CPU. `baseline/perf-2b683654.json` |
| Vanguard pixel sweep of the control (twice) | **captured 2026-12-16, not counted**: review part 2b found 8 blockers in the tool (Reviews); to be captured again after the repair | Control `2b683654`: static Storybook 10.6.0, 2,975 stories in 627 files, five setups, 14,875 captures per pass, two passes (2,746 s and 2,686 s with an 8-worker screen and a 1-worker re-measurement of the 109 captures it flagged: 72 were load-sensitive, 37 still differed or were invalid). The control against itself: 14,845 captures with the same bytes, 17 excluded by pixels, 13 frozen as invalid (5 story errors, 5 that never settle, 3 whose page blocks), 11 with a frozen identity key, **0 changed pixels outside the exclusions**, exit 0. 177 captures have an empty canvas on the control (recorded and compared). Software raster (`--disable-gpu`): in an earlier pass the GPU raster fell back to software for about 1,750 captures. Tool `0da45adb`, `64772b6a` (self-test 25 cases); baseline `baseline/pixels-2b683654.json` (`b9df2e12`) with the command for a candidate pass; plan 02 §4 corrected (`0ce3a503`). Evidence: `~/Projects/vanguard-packs/pixels/2b683654/` (`control/review.html` for the person). Known from the review: 637 captures of pass 1 (205 stories) are single-colour images recorded as valid |
| rc-webapp, side R0: fresh install of the published 2814, all story tests | done 2026-12-15 | 3,840 tests: 3,816 pass, 24 fail; 12 of the 24 also fail alone (8 files), 12 are load-sensitive. Evidence: rc-webapp `tmp/artifacts/2026-12-15-radu-vanguard-base-rc-webapp-before/` |
| rc-webapp: rest of side R0, harness, side C0, zero-difference install | in progress | Side R0, 2026-12-15: builds B1 to B5 (app, nexus, components, widgets, editor bridge) pass; **B6 to B9 (widget image, widget preview, design runtime ×2) fail on the published package** with a missing export, so they are red on the control (inbox `builduri-b6-b9-rosii`). `tsc` 0 errors. Themes: 84 themes, 410 files, same manifest in two runs. Duplicates: 14 packages bundled from two or more paths, 28 possible overlaps with Vanguard's inlined copies. Build-side harness committed (rc-webapp `0cebf192edf`, `6f97e477b29`); `dup-check` and `bundle-diff` committed here. Test side of R0 recorded 2026-12-15 with the probes: Vitest 1,435 files, 11,300 tests, 9 fail, all 9 alone three times out of three (2 from Node 24.14.1, 7 on the branch before this program); story tests 490 files, 3,841 tests, 14 fail, of which 8 fail alone three times out of three and are the baseline, 5 are load-sensitive, 1 is flaky (inbox `story-teste-sensibile-la-incarcare`). Static Storybook: 3,842 stories, 11,526 captures per pass; capture list and probe repaired after the review (F4). Open: F3's R0 rebuild with the repaired build scripts, `side.sh`, `compare-sides`, the R0 capture pass, sides C0 and K0 |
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
- **The package declares no module type** (`package.json` has no `"type"`; `dist/` holds ES modules named `.js`). A
  native Node import works only where Node detects module syntax: measured failing on 20.18.0, working on 22.14.0.
  Bundlers are not affected. A repair (a module type for `dist` that leaves what bundlers resolve, `sideEffects`
  included, as it is) was not made in the fast track.
- **The root entry's declarations need types the package does not declare:** a host with `skipLibCheck: false` gets
  58 errors from `dist/types` (list in the block of 06:03 above). A repair (declare those packages, or ship
  declarations that do not import them) was not made.
- **Library defects met by the acceptance agents** (not repaired): `SearchableSelect`'s search icon overlaps the
  typed text; `Autocomplete` `hideOptionalLabel` does not hide the "Optional" hint; `Input` with a start adornment
  at medium size lets the icon touch the placeholder; `Menu` compound parts do not close on choosing an item and
  `Menu.Trigger` is an unstyled native button; a `Select` bound to a form field starts blank; no empty state for
  tables, no helper text on `Switch`, no label on `SearchableSelect`, no plain card; `useFormStatus().pending` stays
  false inside `<Form action>` (the skill now shows `useOptimistic`); `Tabs` has no default value. From the Dineful pilot's
  review: `Select` has no accessible name when its label is hidden (its combobox points `aria-labelledby` at
  itself); `ToggleButtonGroup` has no single tab stop and no selection on arrow keys; `Alert` has no `role`;
  `SnackbarRoot`'s message bypasses the snackbar's `role="alert"`; `Text` has no element override.
- **The agent material makes the package larger:** unpacked 19,722,856 → 25,620,104 B, of which `docs` 4,557,380 B
  more (fuller component pages and the MCP data) and `dist` 1,075,162 B more (the layered sheet is 1,062,718 B of it). A host's bundle does not grow
  (the probes are within the control's values); the install does. Splitting the material into a package of its own
  was not done.
- **Left open in the agent material** (need `src/` or a decision): the JSDoc size table, descriptions that say
  "Ado", exports without a summary in `exports-meta`, the ProgressBar sentence; the three points lane A1 skipped
  (block of 06:59 above).
- **rc-webapp, a story that races:** `_EmbeddedWidgets.stories.tsx` "Compact Hydration Failed" expects 8 cells; the
  grid has 7 once the SEO Rankings snapshot's hydration fails (control and candidate builds alike), and the assertion
  does not wait. The story's own comment says "the grid keeps its cells".
- **What Vanguard lacks, from the library proof (lane L1):** Button: text-only `children` (an icon beside the label
  is not possible), no `ref`, `id`, `name`, `form`, `title`, `aria-*`, `data-*` passthrough, handlers on a wrapping
  `span`, a loading button that stays enabled and has no `aria-busy`, no destructive type, labels parsed as markup
  even with `translate={false}`. Switch: an `<input type="checkbox">` without `role="switch"`, no `id`, `name`,
  `value`, `required`, `aria-*`, `ref`; the disabled state does not dim; no size below 32 × 18 px. Theming: role
  tokens mapped with `var()` resolve on `body`, so a dark wrapper inside `body` keeps light values; the button
  radius, the switch's unchecked fill and the outline hover fill are literals, not roles; `lucide-react`, `imask` and
  `react-imask` are exact versions (a second copy of `lucide-react` in the host); `typescript5` (23 MB) is a run-time
  dependency.

## Reviews

### 2026-12-19, fast track F2 (Dineful pilot) and F3 (ddd-admin-ui), by Codex (gpt-6.3-astra), read-only, one round

Brief `~/Projects/vanguard-packs/orchestrator/reviews/R-F2-F3-hosts.md`, result `R-F2-F3-result.md`: 10 blockers, 3
majors, 1 minor; no unrelated dependency upgrade, no mandatory Vanguard import in the existing entries, no version
bump found. Not verified by the reviewer (nothing built or run): CSS isolation in a browser, dark mode on `<html>`,
the npm install. What was verified, decided and handed to the lanes is in the block of 05:36 above. No second round.

### 2026-12-19, fast track F1 (package) and F4 (agent surface), by Codex (gpt-6.3-astra), read-only, one round each

Briefs and results as returned: `~/Projects/vanguard-packs/orchestrator/reviews/R-F1-package.md`,
`R-F1-result.md`, `R-F4-agent-surface.md`, `R-F4-result.md`. R-F1: 3 blockers, 3 majors, 4 minors, nothing found that
changes what rankingCoach receives. R-F4: 8 blockers, 4 majors, 2 minors. What was verified, decided and handed to the
lanes is in the block of 2026-12-19 above. By the fast track's rule there is no second round: the repairs are guarded
by tests and then tried by the acceptance run.

### 2026-12-17, M0 narrow check B2 (side scripts with the pixel step, rc-webapp capture side), by Codex (gpt-6.3-astra), read-only

Full text: `reviews/2026-12-17-m0-narrow-b2-codex.md`. Started at 01:58, back at about 02:06. Scope: rc-webapp
`side.sh`, `compare-sides.mjs` and the capture side at `5c07895fc91`; the points of part 2c for the side scripts,
of part 2a for the capture side, 2c.23 and 2c.24 on the rc-webapp probe, and six questions on the pixel step that no
review had seen. **"Ready for gate runs: no."** 25 rows: 18 closed (2 of them with a truthfully stated limit), 7 not
closed (2c.20, 2c.21, 2a.4, 2c.23, 3c, 3e, 3f). No real sequence of commands was found that ends in a green verdict
with bad pixels; two refusals block every archive loop; one acceptance error is in the probe. Outside the list:
nothing reproduced; noticed: the capture-list self-test fails since the probe repair, and a control refused by
`freeze` cannot take the owner's blank list on the same label. This was the last review of these scripts: the
repairs below are verified by their self-tests (old against new), not reviewed again. Triage: "Where the work
stands", step 3.

### 2026-12-16, M0 narrow check B1 (build tools, entry check, theme capture, lock 11, pixel re-measurement), by Codex (gpt-6.3-astra), read-only

Full text: `reviews/2026-12-16-m0-narrow-b1-codex.md`. Same form as narrow check A, on the commits not covered by it:
rc-webapp `5c57e6a6eeb`, `9df8e8aca89`, `2de7846d113`, `9e9a4ee5358`; Vanguard `ec4bd066`, `4f83af66`, `48f47d7e`,
`228e9234`, `c1854b49`. The reviewer ran the Node self-tests (28, 34, 32, 70 and 178 cases, all passing) and its own
fixtures through the real command lines; no build, browser or theme run. **Verdict: not ready. Closed: part 2d-a
findings 18, 19, 22, 24, 26, 27; lock 11; pixel 4, 17, the screen rule, the confirmation rule and its attempts
(asked directly: no sequence of commands found in which the shortened confirmation lets a differing capture pass;
controls screened with 8 + 8 and 8 + 4 workers merged and froze). Not closed: 2d-a 7, 8, 9, 10, 21, 23; pixel 2
and 22; the 5 % count as the brief worded it. Known limit 11 of the pixel README is stated truthfully, 10 was not,
12 partly. Nothing outside the list.**

Triage (the rule in "How this loop ends"): three small repairs (21, 8, 23) to lanes F3 and F12; the rest is text.
Point 21 is repaired although the committed callers never hit it, because the repair itself introduced it and it
destroys evidence. Pixel 2 is not a new path: a control whose clean one-worker attempts disagree in a pixel is
frozen with that pixel masked whether or not its screen had a tool failure; the README said otherwise and is
corrected. The 5 % count is as designed (a tool failure that repeats is not confirmed away); the brief's wording was
looser than the tool's rule.

### 2026-12-16, M0 narrow check A (closure of the points of parts 2c and 2d-a), by Codex (gpt-6.3-astra), read-only

Full text: `reviews/2026-12-16-m0-narrow-a-codex.md`. Not an open audit: for each listed point "closed", "closed
with a stated known limit" or "not closed", with the lines read, and whether the repair lines open a new fail-open
path. Scope: the test gate (rc-webapp `2986219b4a4`), the perf harness (`b0805345`), the lock (`e85a6d28`), the
pixel tool (`b3f5a5bc`, `0a14cf55`), the Vanguard probe, generator and data (`8952184b`, `bb46dc01`). The reviewer
ran the self-tests (115, 192, 158 and 87 cases, all passing) and built its own fixtures; no build, browser run or
live lock. **Verdict: not ready. Test gate: 7 of 7 closed (4 with a stated limit). Perf: 3 of 4, point 15 not
closed. Lock: 4 of 5, point 11 not closed. Pixel tool: 9 of 15 points closed; 2, 4, 17, 22, 32, 37 not closed, and
both additions of `0a14cf55` open a path (the worker script is fetched once; the screen rule is counted per part).
Probe: 23, 24, 33 not closed; generator 14, 15, 30 closed. Nothing outside the list.** Points 2, 4 and 17 are one
defect in the retry branch.

What was done with each open point is the triage table in "Where the work stands": six repaired (lock 11; pixel 2,
4, 17, 22 and the screen rule, with the new re-measurement rule, `228e9234`), seven written as known limits (pixel
32, 37 and the worker script; perf 15; probe 23, 24, 33). The part of the harness
not yet checked (build tools, entry check, side scripts with the pixel step, capture side) gets narrow check B.

### 2026-12-16, M0 closure review, part 2d-a (test gate, perf, build tools, heavy-run lock), by Codex (gpt-6.3-astra), read-only

Full text: `reviews/2026-12-16-m0-part2d-a-codex.md`. Scope: the commits of lanes F6 (rc-webapp `1349b910afb`,
`9a7f3748625`), F8 (`98b68d16`, `4f5b6981`, `f266a42b`), F3 (Vanguard `21a1cb95`, `d06873dc`; rc-webapp
`08d0bc9d84b`, `89bba31f098`, `b82d211c474`; never reviewed before) and L2 (`8e4947ab`, `842209f4`). Not in scope:
the pixel tool and probe, `side.sh`, `compare-sides.mjs`, the capture side, Dineful. **27 findings: 10 blockers, 16
major, 1 minor; 25 classed as possible in an honest run, 2 as needing hand-edited evidence. Of 26 earlier findings 6
are closed (2c.34 tests; 2c.9, 2c.35, 2c.29, 2c.30 perf; 1.30), 20 partly closed, none open.** The reviewer counts
faults, machine sleep, a changed checkout and two agents at once as an honest run.

The blockers: (1) a detached child that shows no environment, holds no descriptor of the run and lost its parent
between two looks survives into the next heavy run; (2) the repaired lock stops any process that has the lease file
open or names the ticket in its command line, and signals a numeric group whose leader no longer matches; (3) a
holder started under another time zone is declared dead and its command stopped, and a suspended recoverer can
remove its successor's lock; (4) a title filter or a tracked test file changed on both sides still passes parity;
(5) the runner and the installed code can change without voiding a run; (6) unhandled errors that differ after 300
characters, and failures with a blank message, earn an exemption; (7) the build normalisation replaces every Rollup
hash by one token, so a changed import target between two chunks of the same name gives equal digests; (8) an
attribution unresolved on both sides passes the duplicate check and a second inlined version of a package
disappears; (9) an entry invariant violated on both sides passes, and a module that only reads the registry
satisfies registration; (10) a failure of the harness itself (script shell refusal, a missing tool) is recorded as
a failed build and can match on both sides. Verdict per tool: no tool in scope may give M0 evidence yet, except
the numerical comparison of `perf/core.mjs` and the collector `vite.stats.config.ts`.

Each claim is reproduced by the repairing lane on the committed code before anything changes; a claim that does not
reproduce is reported as such and changes nothing. Dispositions and the rule that ends the loop: "Where the work
stands".

### 2026-12-16, M0 review of the harness, part 2c (the repairs of parts 2a and 2b), by Codex (gpt-6.3-astra), read-only

Full text: `reviews/2026-12-16-m0-part2c-codex.md`. Scope: the repaired pixel tool and Vanguard probe, the perf
harness, the heavy-run lock, and in rc-webapp `test-report-diff.mjs`, `side.sh` and `compare-sides.mjs`. The capture
and build sides of rc-webapp were left out: lanes F3 and F7 are changing them. **38 findings: 9 blockers, 25 major,
4 minor. Of the 36 earlier findings in scope 6 are closed, 30 partly closed, none open.** The reviewer reproduced
false greens with synthetic input in the pixel comparison, the BL-G6 test gate and the stored perf pair.

The blockers: (1) candidate parts taken from two different builds pass as one candidate; (2) three retries that
agree with a re-measured control replace the frozen control, also after a tool failure; (3) a frozen font exemption
accepts a capture with no font at all; (4) control images, attempts and flags can change after the freeze and are
not derived again; (5) a test run of only the probe files on both sides is judged as a full gate; (6) a baseline
exemption holds when the alone runs fail with another signature or are missing; (7) build results of an earlier
call, and a killed `tsc`, can turn BL-G5 green; (8) a resumed side keeps its completion flag under a new header;
(9) one stored round passes as a complete perf pair. Two more defects fail closed and block any real comparison:
installing the candidate in the same checkout changes files the control's record points at (20), and the pixel step
of `side.sh` still calls the schema-1 interface (21, known and planned). Finding 27 is real in this program: the
lock can be granted while the previous command survives, and the orchestrator's background commands are stopped
from outside after two hours.

**No M0 gate result counts until its tool is repaired again and the result is retaken.** The first part of the new
control sweep (`hostless-classic`: 2,975 captures, 2,770 valid, 205 invalid of which 182 single-colour, 213 flagged,
the same in all three one-worker attempts of both passes; 2,015 s) is a trial of the tool at full scale, not a
control.

Repairs, lane per tool (table in "Where the work stands"). Method: reproduce each finding on the committed code,
repair, add the regression case the review names and show it failing on the old code; where a path can be removed
instead of guarded, remove it (a perf gate verdict only from a live run; comparison owns the list of required
steps). **Rule to end the loop**, asked of the owner in the inbox (`review-2c-cat-de-departe`) and followed as the
default until he answers: close every finding that can happen in an honest run (an interrupted or resumed run,
stale or mixed evidence, a build or an install that changed between steps, a partial list) and every cheap integrity
check; write the scenarios that need a person to edit evidence by hand under "Known limits" in each tool; then one
closure review that checks each repaired finding, then the gates.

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
| 1, 2, 3, 13, 14, 15, 16, 27, 28, 4 (size tools): pairing, the missing candidate comparison, install verification, cases generated from the manifest, lockfile contract | lane F1 | done (`4b7e4ca7` to `08d14951`): all 11 reproduced on the old tools and closed; 7 self-tests, 129 expectations; the orchestrator re-ran the tampered-manifest pairing (exit 3, was 0). Control re-measured without a rebuild; 151 import-cost cases. Exercised on a real candidate on 2026-12-15: `60eba4a5` paired strictly with the control and its comparison passed |
| 4, 5, 23: tier gate and closure check | lane F2 | done (`902a7928`, `97fa9d46`): reproduced and closed; cycles are components (5 entries, 26 folders), outside imports 14, baseline 190; the closure check compares 1,117 exact modules and gives the same verdict on three graphs of the commit; spec 32 tests, self-test 28 cases. The first `--check-against-ref` must name this commit or a later one |
| 6, 7, 10, 11, 12, 17 to 21, 26, 30: consumer build tools in Vanguard and rc-webapp | lane F3 | in work |
| 9, 22, 31: rc-webapp capture list, pixel probe, plan install lines | lane F4 | done (rc-webapp `cc42131389e`, `0289457dbcb`, `34a552f93b8`, `a9141ffc085`): 9 and 22 reproduced on the committed scripts and closed. The list is refused unless lockfile entry, install record, build stamp, the build's own index and (for a local archive) the pack manifest agree; `--verify` checks identity and inventory again. The busy exemption no longer comes from story names (345 stories) but from a list of 211 stories measured with no exemption, each with a reason; the probe requires the phase `finished`. Self-test 37 cases; both blindness proofs hold on the rebuilt static Storybook (wrong setup: 21 of 30 invalid; injected rule: 27 of 27 valid captures differ). The orchestrator re-ran the self-test and `--verify` (11,526 captures) before committing |
| 24, 25: Dineful boundary check | lane F5 | done (Dineful `fd3f7fc5b`): 11 bypasses reproduced and closed; self-test 38 → 99 cases; the check passes on the committed skeleton |

Each repair starts by reproducing the finding and ends with a regression self-test that keeps the false green closed.
No M0 gate result is counted as green until its tool's repair is committed and the result is taken again.

### 2026-12-16, M0 review of the harness, part 2b (the pixel sweep tool), by Codex (gpt-6.3-astra), read-only

Given the committed tool, its contract, plan 02 §4 with the rule changes of `0ce3a503`, and the control sweep's
evidence. Full text: [`reviews/2026-12-16-m0-part2b-codex.md`](reviews/2026-12-16-m0-part2b-codex.md).

Result: 8 blockers, 13 major, 3 minor. The capture and comparison core held (a one-channel change outside the masks
fails; all 29,956 PNGs hash as recorded; the control's numbers match its evidence), but the tool's side doors do
not: a candidate pass can replace its own control through `--control-overlay` (1); a freeze that fails still writes
lists that authorise the difference (2); empty, duplicate and wrong-target evidence passes (3); the re-measurement of
the control uses the candidate's recipe (4); the build label does not prove which assets were served (5); a void
parallel screen can still become evidence (6); a difference that disappears on one retry is dropped silently (7);
and **a valid capture can be entirely blank** (8). The orchestrator checked finding 8 on the control's evidence
before acting: 637 of the 14,875 captures of pass 1, in 205 stories, are single-colour images recorded as valid and
not empty (`actionbutton-actionbutton--default@hostless-classic` is one; the repair lane counted 641 captures in 207
stories, because it also counts a colour that only one image has). Of the rule changes of `0ce3a503` the review
calls three a weakening as implemented: the same-class exemption for frozen invalid captures, identity keys frozen as
whole fields, and "only the retry counts".

| Findings | Repair | State |
|---|---|---|
| 1 to 7, 9 to 13, 15 to 24: `pixel-sweep.mjs` (overlay, freeze, evidence, re-measurement recipe, build binding, screen rules, retries, frozen classes and keys, masks, readiness around the settled shots, requests, hooks, navigation, the documented candidate command, output paths, browser recovery, the CLI) | lane D2, third task | done (`5343a9e4`, schema `pixel-sweep/2`; plan 02 §4 corrected): every synthetic finding reproduced on the committed tool; self-test 73 cases; a browser self-test on test pages and a 25-capture cycle (a persistent 16 px mark stays a difference through three one-worker attempts on both sides; a first-capture-only mark is recorded as load-sensitive). The orchestrator ran the self-test and checked that the removed `--control-overlay` is refused. No browser regression case for findings 20 and 22. Also in it: the full-page finding of the Dineful lane, as a shot mode per capture. The consumer probes must follow the new contract (F7 and F9, second tasks) |
| 8, 14: the Vanguard probe and capture list (blank captures counted valid; busy and pin exceptions wider than their subjects) | lane F11 | in work |

**The control sweep of `2b683654` does not count until these repairs are committed and the control is captured
again**; the frozen lists will change, so the owner's review of them is on hold (inbox `pixeli-control-excluderi`).

### 2026-12-16, M0 review of the harness, part 2a, by Codex (gpt-6.3-astra), read-only

Given the committed diffs of the three repositories and the gates, not the conclusions. Scope: the perf harness, the
rc-webapp test comparison, the six first-render probes, the capture list and pixel probe as repaired after part 1,
and the Dineful sweep helpers. Full text: [`reviews/2026-12-16-m0-part2a-codex.md`](reviews/2026-12-16-m0-part2a-codex.md).
Part 2b (the pixel sweep tool, the consumer build tools as repaired, the side scripts) follows when those are committed.

Result: 7 blockers, 14 major and 2 minor findings. The same kind as in part 1, one level deeper: the tools now reject
missing evidence but still accept evidence of the wrong thing (a report of another run, a list that states its own
expected inventory, a static build of other code under a current index, a perf pair in which one side measured
nothing). The orchestrator reproduced findings 1, 2 and 4 on small inputs before acting (two empty reports compare
green; a file that fails in a hook with its tests passed compares green; a capture list cut to one invented capture
verifies as "inventory 1 captures as expected") and read the code path of finding 6. Found sound: the numbers of the
rc-webapp plan §4.5 and §4.6 against the evidence files, the six probe mutations, the perf baseline's inventory.

| Findings | Repair | State |
|---|---|---|
| 1, 2, 3, 8, 9, 21 (test diff): BL-G6 accepts another run or no run, a suite broken outside an assertion, every control failure as an exemption; re-runs can misclassify; test identity can overwrite evidence; 18, 19: provider-config spec checks spelling, first-render snapshot can be late | lane F6 (rc-webapp) | done (rc-webapp `717a1c42a88`, `f9aeff960cf`, `f2a6ec30bd2`, `9b63832c7f5`; plan `6ace104e340`): 1, 2, 3, 8, 9, 21 reproduced on the committed tool with small fixtures, 18 by its own mutation log, 19 by reading. Only `--gate` gives a BL-G6 verdict, on run manifests for both kinds and both sides; every other comparison is diagnostic and never exits 0. Self-test 39 cases; the five probe specs 17 tests and the probe story pass; 8 mutations of real provider sites fail as they should. The orchestrator re-ran the self-test and the two false greens it had reproduced (now red), and `--gate R0 R0` (red: no manifests). **The R0 test records count as runs but not as a gate control: R0 is recorded again with `side.sh`.** Being wired into `side.sh` and `compare-sides.mjs` by lane E4 |
| 4, 5, 10, 11, 20, 22, 21 (capture list, pixel probe): the list supplies its own expected inventory; a current index can accompany stale code; busy exemptions wider than their evidence; a skeleton counts as ready; a known headless hang is in the full sweep | lane F7 (rc-webapp) | done against the pixel tool of `64772b6a` (rc-webapp `be25da6d66a`, `eb4414637b2`, `03a350b34bc`, `f768b202bbd`, `b11e06636e7`; plan `5d65e3c0594`): all seven reproduced on the committed scripts. `static-build.mjs` writes a receipt that binds archive, install, source and the hash of every served file (3,745 on R0); `--verify` rebuilds the canonical list and compares every field; the busy exemption is a measured table per story and setup (255 stories), matched exactly; a visible Vanguard skeleton is busy and readiness needs painted content. Self-tests 57 cases and 18 cases in Chromium (the old probe fails 13 of those); the orchestrator ran both and the receipt check through the lock. **Not ready for a full pass:** the probe and `--verify --pass` must follow the repaired pixel tool (its run records and parts change, and at assert time it no longer showed held-open requests: 116 of 255 listed captures failed on D2's working copy); two busy entries are unstable between runs (inbox `story-busy-instabile`) |
| 6, 7, 15, 16, 17, 23 (perf): a pair can pass without measured work or on another install than named; battery and noise get a verdict; a stored baseline can look like a gate; less work can look faster | lane F8 (Vanguard) | done (`aafcb0c0`, `819f926e`, `415243f3`): 6, 7, 15, 16 reproduced on the committed code with small inputs, 17 by reading it; the rules moved into `perf/core.mjs`; self-test 75 expectations. The orchestrator re-ran the self-test and checked that `--check` against `{}` and against a pair file, `--out` onto the baseline, and the old battery pair are all refused (exit 2). Plan 02 §1 and §5 corrected. Not done: the gate pairs, which need mains power |
| 12, 13, 14, 21 (Dineful sweep helpers): the wrong screen or a failed preview can validate; the leak test can pass without the sheet; the control fails against itself on aborted prefetch requests | lane F9 (Dineful) | done (Dineful `ffe082e8d`, `97a74d1c0`, progress `1563fb76b`): all reproduced on the old probe (it passes 2 of the 26 self-test cases, the positive controls). `routes.json` version 2 states heading, panel, exact requests and fixtures per route. **Three control routes had been captured in error states on 2026-12-15.** Control against control: request mismatches 20 → 0 of 44, but still FAIL: three captures at 390 px never settle in both passes and one in one pass only (the settle check of the uncommitted pixel tool). Open: the hook `classifyFailedRequest` in `pixel-sweep.mjs` (with D2), the never-settles cause, the full candidate sweep |

As after part 1: each repair starts by reproducing the finding and ends with a regression self-test, and no gate
result of these tools counts until its repair is committed. That includes the R0 test records and the perf baseline.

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

- 2026-12-16: **why the Vanguard buttons had no colour in Dineful** (finding F13 of the walking skeleton): the host's
  bundler (Turbopack, Lightning CSS) lowers every `light-dark()` of Vanguard's sheet to switches that only a compiled
  `color-scheme` declaration defines, and the host sets `color-scheme` inline. Found by the provisional Dineful theme
  the owner asked for in chat; plan 04 §6 corrected and §9 added (eleven gaps a host theme could not close on the
  unchanged package). The provisional theme and a gallery of Vanguard components are committed in Dineful.
- 2026-12-16, 02:00: a network outage (the API was unreachable from about 17:08 on 2026-12-15) stopped the lanes F3,
  F4, D2 and the Dineful theme lane in the middle of their work; the heavy-run lock was left naming a dead owner and
  was recovered by the next waiter, as designed. The lanes were resumed in their own threads at 02:00. The laptop
  runs on battery since 01:52 (inbox `laptop-pe-baterie`).
- 2026-12-15, 16:48: **the first candidate archive passed gate and comparison** (`60eba4a5`, the head of
  `release/5.0-radu`). Its archive is byte-identical to the control, which is what M0 expects: nothing that is
  packed has changed yet. The orchestrator's background run was stopped three times at its two-hour limit while
  the measurements waited in the queue; the pipeline resumed from the manifest each time.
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
