# 02. Performance harness and budgets

Milestone M0 builds the harness; every later milestone is measured with it. Read [`00-baseline.md`](00-baseline.md)
first.

**Goal:** five questions get a number on every archive, and a gate fails when the number gets worse.

1. What does importing a component cost?
2. How big are the stylesheets and the package, and what lands in `node_modules`?
3. Is anything installed or bundled twice in a consumer?
4. Did a pixel change?
5. Did rendering get slower?

## Current state (verified 2026-12-14)

- No size budget exists. `rollup-plugin-visualizer` is installed and used nowhere; `build:analyze` (`package.json:31`)
  promises `dist/bundle-analysis.html`, which nothing writes.
- An older per-export size tool exists (`agentic-plans/uisdk-tools-b/measure-exports.mjs`); its recorded results
  predate the removal of MUI.
- The build already writes a module graph (`.vg-build/module-graph.<outDir>.json`, plugin `moduleGraph` in
  `vite.config.lib.ts`) and a list of bundled third-party packages (`THIRD_PARTY_NOTICES.txt`). The graph names
  chunks before `deterministicChunkNumbering` renames them (measured 2026-12-15: 430 of 3,235 names differ from the
  shipped files, and 46 entries differ between two builds of one commit). It is consistent in itself, so a closure
  walked inside the graph is right (`closure-check` gives the same result on three builds); mapping a graph name to
  a shipped file needs the renumbering, which `pack-local.mjs` applies for `inlined-modules.json`.
- No visual regression in this repo, in rc-webapp or in Dineful. Parity here is computed-style comparison
  (30 `*Parity.stories.tsx`, 22 `*.differential.spec.tsx`) and 142 `data-slot` specs.
- One run-time measurement exists: a `<Profiler>` commit count in `src/core/Form/_FormBoundInputCommits.spec.tsx:40`.
- rc-webapp's shared Storybook build is cached and rebuilt only when watched paths change; `node_modules` is not
  watched (`scripts/storybook/storybook.py:51-52` in rc-webapp).
- `tools/treeshake-probe.mjs` exists: public package specifiers, eager and lazy sets by reachability, `--check`.

## 1. Tools

All under `agentic-plans/base-library/tools/` (never shipped). Each prints a table, writes JSON and takes
`--check <baseline.json>` to exit non-zero when a value is worse than the recorded one by more than its tolerance.
After the independent review of 2026-12-15 every tool also follows these rules: `--out` may not name the baseline;
the baseline is read before anything is written and refused when it is empty or belongs to another tool; an item
present on one side only (a case, a stylesheet, a build, an entry) counts as worse; `--from <result> --check
<baseline>` compares two recorded results without measuring again; and each tool has a self-test under
`tools/_selftest/` that keeps the false greens the review found closed. For `tools/perf/` the rule is stricter
since review part 2c (2026-12-16): `--from <pair.json>` is a replay of a stored pair, validated as a whole (result
schema 3), always diagnostic (exit 3, or 2 when the file is not a pair) and never a gate verdict; and `--out` must
name a file that does not exist yet, so a failed run cannot leave an earlier result under its name.

| Tool | State | Measures | Tolerance |
|---|---|---|---|
| `treeshake-probe.mjs` | exists | Per case: eager modules, eager minified and gzip bytes, lazy chunks reachable through `import()` and their bytes | +1 % gzip (integer bytes), +0 lazy chunks, same case inventory |
| `vite-probe/` | exists | The same cases built with Vite 7 for production, from an installed archive | +1 % (integer bytes), +0 lazy chunks, same case inventory |
| `entry-fixture/` | to write (plan 03 §2) | Four bundlers on the installed archive: compatible entries behave as today on first render; lean entries contain no rankingCoach module | pass or fail |
| `css-stats.mjs` | exists | Per stylesheet: bytes, gzip, brotli, rule count, `!important` count, `.Mui*` tokens, selectors not anchored to a Vanguard class or `data-slot`, class tokens defined by more than one module, layers | 0, same sheet inventory and definitions |
| `package-footprint.mjs` | exists | Archive size, unpacked size, file count per top folder; `node_modules` size and package count after installing into an empty project | +1 % |
| `closure-check.mjs` | exists | Whether the module closure of each lean entry (from `.vg-build/module-graph.dist.json`) contains a module from a deny list | 0 |
| `lock-diff.mjs`, `verify-install.mjs` | exist (plan 01) | Lockfile differences by package; installed files against the manifest | n/a |
| `dup-check.mjs` | exists | In a consumer build: any package whose modules are bundled from more than one path (two copies of the same version count); packages Vanguard inlines that the consumer also bundles. Reads the build inventory, needs the lockfile, compares every bundled package path on its own, checks the inlined-modules map against its archive (`--pack-manifest`) and reports a module it cannot attribute. Since `4f83af66` (closure review part 2d-a): an unresolved attribution is red on the side that has it, also when both sides have it; every inlined version is its own path; the report is bound to the archive's map, its file list and the lock's integrity | 0 new; missing or stale evidence is an error (exit 2), not a pass |
| `bundle-diff.mjs` | exists | Two consumer builds compared by logical entry and route, not by hashed file name: JS and CSS, raw and gzip; per build a complete normalised digest (source maps included; the version stamp normalised, the full names of hashed files replaced and every reference between files counted, so a changed import target shows). Since `ec4bd066` (closure review part 2d-a): the record is recomputed from the preserved build folders; an entry on one side only fails; build status compared with build status | 0 on the total of each entry; per-file changes are listed; `--require-identical` in M0; a build red on both sides is listed as such, a status that differs fails; with the Next adapter `--check` needs `--policy report`, gives no verdict and exits 4; missing or stale evidence is an error (exit 2) |
| `pixel-sweep.mjs` | exists | Screenshots of a URL list with identity and readiness assertions; byte-equal fast path, pixel difference otherwise | 0 pixels |
| `tools/perf/` (its own Vitest browser setup; runs on the installed archive) | exists | Mount and update time, style recalculation, per scenario | +10 % median in pair mode; below 1 ms, 10 % + 0.2 ms; decided on raw values (the display rounds to 3 decimals); counts: no increase of median or maximum, also in the stored comparison; a gate verdict only for the full live run (§5) on mains power. Exit 0 only for a control and candidate pair within tolerance; 7 measured but diagnostic only (a single run, a stored comparison); 8 the A/A passed (a reference, not a verdict on any archive) |

When a tool is stable it moves to `scripts/perf/` with a spec in the `scripts` project, and `files` in `package.json`
gets a negation so it is not shipped.

## 2. Import cost (BL-G3)

- **Cases.** One case per folder of the primitives and core tiers in `src/tiers.json` that has a public subpath,
  imported as a namespace (136 on `2b683654`; `_showcase`, `MUIComponentsShowcase`, `AutocompleteWithAnchor`,
  `DateRange` and `ListItem` have no subpath), plus the 15 fixed groups already recorded: 151 cases. The list is
  generated (`tools/probe-cases.mjs`); a case present on one side only fails the check, so a new subpath needs a
  re-recorded baseline, and that commit says so. The pilot set of plan 06 becomes a group of cases in M4. From M1
  each case is measured twice: through its compatible path and through its lean path.
- **Bundlers.** esbuild explains causes quickly (it lists the largest inputs per case). It does not predict what
  another bundler ships, so the gate also runs `vite-probe` (what rc-webapp uses), and Next.js production route
  payloads are measured in the entry fixture and in the Dineful pilot
  (`.next/diagnostics/route-bundle-stats.json`).

### Budgets

Two columns, two rules.

- **Compatible entries** must never cost more than the control build of the same upstream commit. They are not
  expected to shrink in M1: they keep the rankingCoach abilities on purpose.
- **Lean entries** have targets. The targets are estimates from the measured closures and are **confirmed or
  corrected after the first M1 measurement**; where one is missed, the remaining cause is named.

| Import | Compatible, now (gzip KB) | Lean target (gzip KB) | Lean lazy chunks: M1 → M4 |
|---|---|---|---|
| `Text` | 63.4 | ≤ 6 | 0 → 0 |
| `Icon` | 33.1 | ≤ 6 | ≤ 140 → 0 |
| `Button` | 101.6 | ≤ 15 | ≤ 140 → 0 |
| `Switch` | 64.8 | ≤ 8 | 0 → 0 |
| `CheckBox` | 131.6 | ≤ 15 | ≤ 140 → 0 |
| `Input` | 163.5 | ≤ 35 (provisional) | ≤ 140 → 0 |
| `Select` | 166.7 | ≤ 40 (provisional) | ≤ 140 → 0 |
| `Modal` | 115.0 | ≤ 30 (provisional) | ≤ 140 → 0 |
| `DatePicker` | 163.4 | ≤ 60 (provisional) | ≤ 140 → 0 |
| Button + Input + Select + CheckBox + Switch | 171.2 | ≤ 50 (provisional) | ≤ 140 → 0 |
| `Tooltip` | 10.0 | ≤ 10 | 0 → 0 |

The first five targets follow from moving the sanitiser, the word animation, the translation service and the asset
map out of the closure. The provisional ones need more than that: `InputBase`, `Select`, `DatePicker` and `Modal`
import the translation service themselves, and the form binding reaches the validators (plan 03 §3, §5).

The lazy chunks are asset modules. After M1 a lean host gets only the icons the tiers use themselves (67 names in two
sizes today); after M4 primitives import their glyphs directly and a lean host gets none.

`closure-check.mjs` turns the cause into a rule for lean entries. Deny list: `helpers/sanitize-html`,
`@react-spring/*`, `custom-hooks/use-dynamic-import/assets/**`, `libphonenumber-js`, `services/*.service`,
`stores/window.store`, `helpers/translation-helper`, `rxjs`, `src/rc/**`. It records the exact denied modules per
entry and per loading mode (eager, lazy) and fails on any new one, on a lost entry, on a graph edge that is neither
a chunk nor a classified external package, and on a tiered folder missing from the manifest. Three folders without a
public entry (AutocompleteWithAnchor, DateRange, ListItem) are a named M0 exception list, emptied in M1. A module
that moves from eager to lazy is not a failure. The baseline only shrinks, checked with
`--check-against-ref <commit of the last accepted milestone>`.

## 3. Stylesheets, package, duplicates (BL-G3, BL-G8)

- **Stylesheets.** `css-stats.mjs` on every shipped sheet. Baseline for `style.css`: 1,062,581 B, gzip 159,342 B
  (Node zlib level 9; Apple `gzip -9 -n` gives the 159,369 B first recorded), 1,863 selectors without a Vanguard anchor,
  611 `!important`, 2,073 `.Mui*` tokens, 2 class tokens defined by two modules. Budgets for the sheets plan 05 adds
  are set from their first measurement.
- **Package.** Baseline (control archive): 5,966,614 B, 6,172 files, 167,044 KiB on disk after install (101.2 MB as
  the sum of file sizes, which is what the tool gates). Plan 03 §7A does not change what is
  installed. The target of ≤ 95 MB installed and ≤ 32 MB for the package itself belongs to plan 03 §7B.
- **Duplicates.** `dup-check.mjs` reads the consumer's build output (Rollup's module list for rc-webapp, Next's
  analyzer output for Dineful), not only its lockfile, and reports every package whose modules come from more than
  one directory. Vanguard's inlined copies are identified through `THIRD_PARTY_NOTICES.txt` and the module graph.
  The first report in M0 is the input for BL-O6.
- **Which consumer builds.** In rc-webapp every build that contains Vanguard code: the customer app, the standalone
  components, the widgets, the widget image and widget preview, the design runtime. Nexus contains no Vanguard
  code; the editor bridge contains exactly one Vanguard module, `dist/index-editor-bridge.types.js` (the bridge
  constants; corrected 2026-12-16 from the R0 entry report). Both serve as controls that must come out
  byte-identical. The rc-webapp plan lists them.
- **Consumer bundles.** `bundle-diff.mjs` maps files to logical entries (Rollup's manifest in rc-webapp; route
  bundle statistics and each route's client reference manifest in Dineful), so a changed content hash is not a
  "new chunk".

## 4. Pixels (BL-G7, BL-G10)

One tool, three uses: Vanguard's stories, rc-webapp's stories, Dineful's pages. A pixel gate can lie in both
directions; the rules below are there to stop that.

**A capture is valid only if**

- the page shows the story or route that was asked for (story id read back from the frame; URL for a route);
- the theme setup is the one asked for (attributes on `html` and `body` read back), and the theme that wins the
  cascade on `:root` is the setup's (stock sheet, host sheet or none), compared token by token with each sheet's
  values; a story that pins its own look, scheme, stock sheet or host sheet passes only when that is the pin it is
  reviewed to have for that setup (Vanguard: `PINS`, 812 stories, 2,354 captures, equal in both control passes and
  each backed by the story source). (Corrected 2026-12-16 after the review: any write by the story or the preview
  excused any value, and the preview writes the scheme on every story; a story that switched the stock sheet back on
  under Direct Channel passed.) The winner is proven by evidence (corrected again 2026-12-16 after review part 2c,
  probe `8952184b`: a host sheet holding one unrelated token won as host): by tokens the two sheets set differently,
  or stock-only ones, read from every stock rule that matches `<html>`; tokens that other CSS also sets are no
  evidence; a sheet applies only when its media query matches; without evidence the theme is unconfirmed, which is
  invalid, with one exception the probe has had since `8952184b` and this text did not state (corrected 2026-12-16
  after the narrow check, point 23): in a hostless setup, a story that sets every evidence token itself (it carries a
  theme copy of its own) is accepted once the stock sheet is verified off; there the probe proves that the stock
  sheet is off, not that no theme value reaches `:root`. It is listed under the probe's known limits.
- nothing indicates failure or waiting: no error overlay, no Storybook "story threw" panel, no skeleton, loader or
  spinner (an indeterminate progressbar, one without `aria-valuenow`, counts as busy; a determinate one is content),
  and the network requests the story is known to make have completed with a 2xx answer (or the status the list states
  for that request). A known request is an exact path or URL, not a substring, and a failed exact request is a
  problem; a request that is open when the accepted pair of shots starts, or that starts during it, makes the
  capture not ready (review part 2c). A story whose busy state stays visible at rest is exempted only by a measured table, per story
  and setup, with the exact count of each indicator (Vanguard: `BUSY_AT_REST` in `tools/vanguard-at-rest.data.mjs`,
  89 stories, 443 captures, measured on every story in every setup with no exemption, by what a person sees and by
  what the pixel tool counts, the two counts equal in every entry; Vanguard's Skeleton, Loader and loader slots are
  busy indicators).
  (Corrected 2026-12-16 after the review: a story-id name match switched every busy check off for 805 captures,
  "spending" matched "pending", and 78 of the matched stories were not busy at rest.)
- the page settles: the capture is the first of two consecutive byte-identical shots; a page that never settles, or
  whose main thread answers no script, is invalid, with what kept changing recorded; readiness and the probe's
  identity are read again after the settled pair and must be unchanged, and the render phase must be finished;
- it shows something: the probe finds a visible subject at shot time (text, a box, a shape, an image or a canvas
  that paints inside the shot in a colour that differs from what is behind it; hidden text, a role, a transparent box
  or a closed portal do not count; a canvas and an image count by their pixels, an iframe only with same-origin
  content, a background `url()` only when it loaded; behind a story pinned to the dark scheme is the dark canvas,
  so white text on it is a subject), and a single-colour image is valid only if its id is on a list of intended blanks
  that a person reviewed. On the first control sweep 641 of 14,875 captures, in 207 stories (83 of them blank in all
  five setups), were single-colour images counted as valid. Two causes were capture defects and are fixed: external
  images (now served by a fixed local picture) and stories that declare a phone viewport (now captured at that size).
  The rest is listed per story and setup with its cause in `BLANK_AT_REST` (177 stories, 547 captures, seven causes),
  which counts only after a person's review; 14 stories (58 captures) stay unlisted and invalid until the owner
  decides: 10 that paint nothing without a reason, and near-white or near-black subjects on a page of the same
  colour;
- no uncaught page error, unless the capture is declared to expect one;
- fonts are loaded (`document.fonts.ready`), and the browser build and font files are the same on both sides.

An invalid capture fails the sweep; it is never compared. The one exception is frozen from the control, like the
exclusions: a capture that is invalid in both control passes for the same typed reason (`story-error`, `not-ready`,
`busy`, `never-settles`, `page-blocked`, `renders-nothing`) is frozen with its class, its normalised failure
signature, the whole compared identity and its image (hash and size; for `never-settles` also the mask of the
pixels that kept moving; `page-blocked` has no image), and the candidate must reproduce all of them for that id. (Corrected 2026-12-16 after the independent review, part 2b: "the same class" let
an unrelated new failure pass.) A capture that is invalid for a tool reason in every authoritative control capture
cannot be frozen: it is a harness defect to fix.

**A capture the control does not agree with itself on is recorded and not judged** (corrected 2026-12-17 from the
first real control, rc-webapp side C0; before, one such capture made the freeze refuse the whole control, and no
remedy was written). In 32 of its 49 parts (7,680 captures) 137 captures of 65 stories were of this kind, 1.8 %:
valid in some one-worker captures and invalid in others (43), invalid with an image that differs (31), a required
identity key that differs (23), invalid with different classes or signatures (21), invalid with a differing identity
(14), an image size that changes (5). They are application stories that do not render the same way twice, so a
control of this size would never freeze. The freeze writes them to a fourth list, `inconsistent-control.json`, with
the kind and every authoritative capture; a candidate still captures them (the inventory rule holds), never flags
them, and their rows read `not-judged`, counted in the report beside the verdict. A freeze with more than 5 % of the
list not judged is refused, so no comparison silently judges less than 95 % of a list; with previous lists a new
entry is a shrink problem like a new exclusion. Still a refusal: a tool reason in every capture, a flagged id that
was not re-measured, an unreviewed single-colour capture.

**How a comparison judges what the control does not repeat is the owner's decision, given as a reviewed policy**
(added 2026-12-18 from the trial of two identical builds; before, this plan assumed that a candidate equal to the
control compares clean). The same rc-webapp build as control and as candidate, 960 captures through the whole flow:
35 rows fail, 3.6 %. 22 are on ids whose six one-worker control captures are not equal, so the frozen mask or record
does not cover a seventh rendering; 12 have a control that is not the frozen one when it is re-measured hours later;
1 is a candidate that renders two ways against a control that repeats. On the real list 5.5 % of a control's captures
are of the first kind (419 of 7,680). The gate as written is therefore red for every candidate, and which of these
rows may pass decides what the gate proves; that is not a harness detail. The capture procedure, the freeze and the
lists do not change. `pixel-sweep compare --policy <file>` takes a file reviewed by a person (schema
`pixel-sweep-policy/1`, `reviewed.by` and `reviewed.at`): `unstableOnControl` is `exact` or `not-judged`,
`controlDrift` is `refuse` or `not-judged`, and `notJudgedLimitPercent` is the share of the compared rows that may
be not judged for any reason before the verdict is FAIL. Without a policy the comparison is exact, as before. A row
not judged by the policy is listed with what it would have been, and a row that fails on an id with a stable control
stays red under every policy. An agent never signs a policy: until the owner has, a gate is judged without one and
the same comparison is run a second time, as a diagnostic, with the proposed policy. Since nothing captured depends
on the policy, the owner's answer never needs a new capture.

**Determinism:** `prefers-reduced-motion: reduce`, a stylesheet that sets `animation: none` and `transition: none`
and hides carets; `Date` starts at a fixed instant and flows (corrected 2026-12-16 from the control sweep: a fixed
`Date` drew charts with no bars and made a story hang, and a shot taken with the clock paused differed from the page
at rest; corrected 2026-12-15: a clock paused before navigation leaves the Storybook render stuck); animated images
are detected by their content, not by a `.gif` suffix, and frozen to their first frame, and an animated image used
from CSS (a background or a pseudo-element) makes the capture invalid; external hosts are blocked, and the Vanguard probe answers an external image request
with a fixed local picture so the place of a photo is not blank; animations driven by script are held by the probe
(the Skeleton shimmer) or caught by the settle rule. The browser runs with `--disable-gpu` and the browser flags must
be equal on both sides: in one pass Chromium's GPU raster fell back to software for about 1,750 captures, which then
differed from the rest. Motion itself is therefore not covered by pixels; the `perf` project and the story `play`
tests cover behaviour.

**Speed and the authoritative result:** one worker is authoritative. A sweep may be screened with several workers
(8 on the Vanguard control: 171 ms per capture against 1,012 ms with one, measured under load on 400 captures; against
the 1-worker passes the first 4- and 8-worker passes were byte-identical and the second differed in 1 and 2
captures, which is what the screen is for); what the screen flags, by pixels, validity or identity, is
measured with one worker three times, on both sides, each side with its own list, probe and options. Any attempt
that differs is a difference; only a capture that is equal in all three is recorded as load-sensitive, listed in
the report with every attempt kept, and counted next to the control's own count. The re-measured control is compared
with the frozen control (a control that drifted is a problem, not load-sensitivity) and a re-measurement belongs to
the candidate run it was made for. (Corrected 2026-12-16 after the review: one matching retry dropped a real
first-visit difference silently.)

Corrected 2026-12-16 after the narrow check and the first measured rc-webapp control part (tool `228e9234`; 52
minutes for 300 captures, half of it three one-worker attempts per pass for 48 captures that were invalid in the
same way every time):

- *One exception to "three times".* A flag that says only "invalid in the same way" (control pass 1 and pass 2, or
  the candidate screen and the control's frozen entry: same class, signature, compared identity and image) is
  confirmed by one one-worker look, and by none when the screen itself ran with one worker. Anything other than
  exactly the same invalid record escalates to the three attempts per pass. A capture whose class is a tool failure
  is never confirmed this way. Such a capture can only end as "invalid, as frozen", which both sides already agree
  on; what is lost is the chance that five more looks would have shown it valid.
- *Every attempt that was made counts.* A run in which an attempt the rule requires is missing is refused, an
  attempt outside the rule is refused, and a failing attempt is a difference whatever the screen said (before, a
  passing one-worker screen was taken first).
- *A tool failure on the screen* is re-measured like any flag and passes only when every one-worker attempt on both
  sides is clean. It is reported under its own status and counted in the freeze and in every comparison, never as
  load-sensitive. A control is never frozen on a capture whose one-worker attempts are not all clean. (This text said
  "never erased by retries"; the tool did not do that, and on a sweep of thousands of captures with several workers
  a transient failure followed by three clean, equal measurements is a measurement.)
- *The 5 % rule* no longer voids a screen (corrected a third time, 2026-12-17, from side C0): two four-worker
  passes of the same build disagreed on 662 of 7,680 captures, 8.6 %, and of the 335 ids re-measured in the first 17
  parts 190 were equal and valid with one worker, so the rule refused a control for the load of the machine, not for
  the build. The count of disagreeing flags (not the captures invalid in the same way in both passes) stays in the
  screen record and in the merge output as information, on the control as on the candidate, and every disagreeing
  flag is re-measured with one worker. The limit of 5 % now applies to the authoritative outcome: the captures the
  freeze cannot judge (above). (Before: tool `0a14cf55` stopped voiding a candidate, measured with 4, 10 and 44 of
  44; the rule it kept for the control was counted per part and over the merged run.)
- The report of a comparison says how many captures were passed as frozen-invalid and so not compared; that number
  is read with the verdict.

**Stories mocked through a service worker** (MSW in rc-webapp) are captured from a served build (`--base-url` with
`--served-root`), never from a static folder: the tool's routed origin is not a secure context, so no worker starts
there. A response counts as made by a worker only on the browser's own report, and only for a path that is no file
of the build; the worker script must be a same-origin file of the build whose served bytes are the build's. The
paths a worker answered are part of the compared identity. A `next start` server cannot be swept yet (README of the
tool, known limits); that waits for M5.

**Inventory:** the list of ids must be identical for control and candidate. A story missing on one side fails the
sweep. A gate list declares a complete inventory, which the tool checks against the build's `index.json` (stories)
or takes as declared (routes); a sample list is refused for a control or a candidate. A story capture may not
override the story it names, and a route's URL is checked against the intended URL: a redirected navigation is a
problem. Client navigation counts only when the document survives it and the DOM changes.

**Exclusions are frozen from the control.** The control is captured twice. A story whose two control captures
differ goes to `exclusions.json` with the region that differs. The candidate is compared against that list; the list
is never recomputed from the candidate: lists are written only by a freeze that succeeded on two distinct complete
passes of the control and are bound to that run. Its size is reported and may only shrink between milestones, which
the tool checks against the previous approved lists (ids, identity values, masked area, image dimensions, invalid
reasons and blanks); a freeze names either those lists (`--previous-lists`) or that it is the first approval
(`--first-approval`). The mask of an exclusion is the exact set of pixels that differed between the authoritative
one-worker captures of the control, a size change between them makes the capture one the control does not agree
with itself on (not judged, above), and every
difference inside a mask is still shown in the candidate's report. Identity values that differ between the two
control passes (a font loaded or not by shot time, a request the browser refused for lack of resources) are frozen
per capture as the whole tuples of values seen together on the control (so neither an empty set nor a combination
never seen in one capture passes), never as a whole key, and only for the few keys that do not carry
required identity. (Corrected 2026-12-16 after the review: whole keys and masks twice the size of the change.) A
person reviews the first lists (decision inbox `pixeli-control-excluderi`).

**Fresh builds:** the static Storybook is rebuilt for each side (in rc-webapp the cached build does not notice a
changed `node_modules`) and bound by a build receipt (`pixel-sweep.mjs receipt --root <tree> --archive <tgz>`):
the receipt, not the bytes, tells two builds apart, so two separate builds with identical trees are a valid pair
(control and candidate in M0) and one build compared with itself is refused. The receipt is checked before a run and
before and after every attempt, and all parts of one side must share build, receipt, served root and options.

**Comparison:** identical PNG bytes pass; otherwise count differing pixels (threshold 0, no anti-aliasing allowance)
and write a three-panel image. Output: `report.json` and an HTML page of differences, sorted by size. `compare`,
`merge` and the re-measurement read every PNG again and refuse a file whose bytes do not match its recorded hash;
they also refuse empty, duplicate, mixed or wrong-target evidence, and report an inventory difference id by id. Every
run carries a manifest (tool, probe, list, profile, browser) and the digest of the served tree read before and after
every attempt; attempts are immutable. Images, panels, flags and lists are derived again from the files on every
read, a gate probe declares the files it reads (equal on both sides, or belonging to one side), a failed probe
teardown voids the run, and a diagnostic compare is never a pass (exit 3).

**Full-page shots:** Playwright resizes the page for every full-page shot, so a page that reacts to a resize never
yields two identical shots (measured in Dineful at 390 px: 15 resize events during 8 shots). The shot mode is
therefore a field of each capture and part of its identity: `full-page` (the default; right for stories) or
`viewport-once` (the viewport grows once to the page height before the settle shots; right for pages with resize
observers, wrong for a story that sizes itself from the viewport: a Textarea story gave two images on four loads).
Chromium also rebuilds a page's font faces on every full-page shot: 110 of 2,975 host-storybook captures were "not
ready" for that alone. The Vanguard probe therefore has a step `fontsAtRest` in every capture (wait for the render,
one discarded full-page shot, wait for the fonts) before the settle shots.

**Sweeps**

| Where | Source | Setups | Size |
|---|---|---|---|
| Vanguard | `pnpm build-storybook` → `storybook-static/index.json` | hostless × looks `classic`, `designLanguage`, `default`; host themes `storybook`, `directChannelShipped` (`src/test-utils/host-themes/host-themes.ts:26`); from M2 also with `theme-default.css`; from M3 also with `core.css`. The probe applies each setup itself and reads it back: a static build bundles `.storybook/theming.css` into one sheet and has no global for hostless or for the look, and the dev server's `data-vite-dev-id` owner element does not exist there (217 story files call `withoutStorybookTheme`, the host-theme toolbar relies on it too), so the probe recreates it by moving a prefix of the bundle from its first rule, every selector and declaration of which must come from the stock sheet (798 rules moved, 799 of 799 source rules matched on `2b683654`; the bundler merges the `:root` blocks); a rule before the stock rules, or a bundle whose declarations differ, is refused. A story that declares a Storybook viewport is captured at that size (23 stories), because a bare `iframe.html` never applies it | 627 story files, 2,975 stories, 14,875 captures per pass on `2b683654` (Storybook 10.6.0) |
| rc-webapp | the shared static build (`python3 scripts/storybook/storybook.py static`, port 6007; the repo forbids starting another Storybook) | direct-channel classic; direct-channel with the design language; strato classic | 489 story files, about 3,841 stories |
| Dineful | a production build served locally, with a seeded session and mocked API (its plan says why not `next dev`) | light and dark, 1440 and 390 wide | pilot route, the original route, ten control routes |

Stories cover components at rest. They do not cover what happens after interaction, or app entries that are not
stories. So the rc-webapp plan adds: stories with a `play` function captured after it ran, and a first-render check
on each real app entry (customer app, public widgets, editor bridge, embedded roots).

The tool takes a setup hook per run (seed a session, register API mocks) and a list of steps per capture (hard
load, or client navigation from another route), because the leak test in Dineful needs a page reached by navigating
away from a Vanguard route.

The tool loads `playwright` from the repository it is run in, because the three repositories pin different versions
(1.49.0, 1.65.1, 1.62.x); control and candidate of one loop always use the same one.

## 5. Run-time speed (BL-R9)

A Vitest browser project `perf` (Chromium, `fileParallelism: false`, not part of `pnpm test`).

| Scenario | Measure |
|---|---|
| Mount 500 `Button`, 200 `Input`, 200 `CheckBox`, 100 closed `Select` | React `<Profiler>` `actualDuration`; median of 15 runs after 5 warm-ups |
| Open one `Select` with 1,000 options; type three characters | `openToOptionsMs`: until the options are in the DOM; `openFirstOptionMs`: until the first painted frame in which the first option is visible and shows its label (it has a box, is not hidden, no ancestor at opacity 0, text not transparent); update duration |
| `DataTable` 200 rows × 8 columns: mount, sort | mount and update duration |
| `Modal`: open and close 20 times | duration, retained DOM nodes afterwards |
| 300 `Icon` of 30 pinned names | time until every glyph draws (a path with a drawing command after its first move, a shape with real size), one geometry per name, 30 different ones |
| 2,000 `Text`: plain, and with markup | mount duration |
| A page of 2,000 Vanguard nodes with the full stylesheet, then with each new sheet | `RecalcStyleDuration` and `LayoutDuration` from the Chrome DevTools protocol; stylesheet parse time; the computed style of each of five probe elements must change, and the inverse step must restore it |
| Switch the look on `body` with 2,000 nodes mounted | style recalculation |

Each scenario runs for compatible and, from M1, lean entries (the `--entry` switch of `run.mjs` was removed after
review part 2c: it was an unchecked alias of the measured imports; lean entries come back in M1 with a resolution
the tool checks). A scenario more than 10 % slower than the control's
median fails the milestone until explained. Timing is noisy on a laptop: each scenario file is its own run, and
control and candidate alternate file by file (`tools/perf/run.mjs --control … --candidate … --aa <A/A result>`), with
the laptop on mains power and both projects installed fresh for every pair. (Corrected 2026-12-16: with whole
sessions alternating, two control sessions ran back to back, a fast stretch of the machine fell on both, and a pair
of byte-identical archives failed by up to 19.46 %.)
A stored `baseline/perf-*.json` is a smoke signal only: on 2026-12-15 the same archive read up to 34.5 % slower two
hours after its baseline, on battery. The scenarios run against the packed archive, not against `src/`, because the
control is an upstream commit that does not contain them. The Select's "type three characters" update is
informational: the typeahead buffer resets after 500 ms and React does about 0.2 ms of work there.

**What counts as a gate verdict** (tightened on 2026-12-16 after the independent review, part 2a; the rules are
`tools/perf/core.mjs`). The pair measures one declared list (12 scenario names, 38 metrics) on both sides: 15 runs
after 5 warm-ups, in 3 interleaved rounds, every scenario. Both archives are checked against their pack manifests,
both installs are verified file by file and must resolve the same third-party versions and integrity; two archives
with identical bytes and different provenance (control and candidate in M0) are a valid pair. The power source is
read before and after every session and must be mains throughout. A pair whose pooled medians are within the limit
while one paired round is outside it is inconclusive: it is repeated, at most 3 attempts in all, and then reported
inconclusive, not passed. A missing metric, an empty or non-finite sample, a run restricted with `--only` or with
fewer runs, rounds or warm-ups, and a run on battery end as "not a gate verdict". Exit codes: 0 pass, 1 slower,
2 usage or refused, 3 not a gate verdict, 4 a step failed, 5 inconclusive. The informational set is the explicit
list in `core.mjs` (the Select's `type3SyncMs` and `type3ActualMs`); nothing becomes informational because it is
small. Every scenario asserts what it rendered through `scenarios/checks.mjs` (since review part 2c: all 1,600
table cells after the mount and after the sort, the visibility of the options, a changed computed style on five
probe elements for the stylesheet and look steps), so less work cannot read as faster. (Corrected 2026-12-16: on
control `2b683654` the Select's list is inserted inside an element at opacity 0 and fades in, so "first option
painted" is measured at the first frame in which it is visible, not at the frame after insertion.) A comparison with a stored `baseline/perf-*.json` (`--from <result> --check <baseline>`) prints
"DIAGNOSTIC ONLY". The stored baseline of `2b683654` was recorded on battery with the old tool: it passes the new
schema check and stays a smoke reference until it is recorded again on mains power.

**The harness must measure equal bytes as equal.** A control and candidate pair is a gate verdict only with `--aa`:
a passing A/A of the control's bytes in two fresh projects, with the same tool, browser, Node and CPU, at most 24
hours old (a default, not a measured limit). The A/A reference is a complete schema-3 live result and is validated
like any pair (rounds, unit order, sessions, power readings, install receipts, verdicts and medians recomputed), not
accepted by the shape of its file; results written before review part 2c (schema 2) are refused. Since the closure
review part 2d-a: each project runs from its own copy of the Vitest config, and the installed package, that copy, the
lockfile and the scenario sources are verified again after the last unit run; a stored result's install, unit,
power and final-check times must form one window; a control and candidate result is a gate verdict only with the
receipt of its A/A reference. The perf gate does not prove that rendering is correct; that is the pixel gate's job
(BL-G7). Known limits are at the top of `tools/perf/run.mjs`. Two byte-identical archives that fail or stay inconclusive are reported
as a harness difference (exit 6), not as "slower". Machine load is recorded per file (1-minute load average, CPU of
processes outside the run) and is not gated: over 60 recorded files its correlation with the medians was weak and of
mixed sign (|r| at most 0.37), so no threshold can be justified. Inconclusive attempts are common on this machine
while other agents work (3 of 5 on 2026-12-16); exit 5 after three attempts is a result to repeat, not a pass.

## 6. Server rendering and Next.js

`src/_ssr.spec.ts` renders every root export in plain Node and keeps an allow-list of failures. Missing today: the
196 `./common/*` subpaths, and any check inside the App Router. The entry fixture of plan 03 §2 adds a Next.js 16
production build and hydration check on the installed archive from M1; the Dineful walking skeleton reports what a
real App Router app hits in M0.

## 7. M0 run list

In this order, results into `baseline/` and [`PROGRESS.md`](PROGRESS.md):

1. `pnpm exec vitest run --project spec`, `--project scripts`, `--project codemods`, `--project knob-sweep` (the
   Storybook project is recorded: 2,970 tests).
2. First control archive with `pack-local.mjs`; BL-G2 on it.
3. `css-stats`, `package-footprint`, `vite-probe` baselines.
4. Tier manifest (plan 05 §1), then the `closure-check` baseline and the boundary gate in report mode.
5. Vanguard pixel sweep of the control, twice, to get the exclusions.
6. `perf` baseline.
7. rc-webapp and Dineful steps of M0 from their plans.

## Decisions

- ⚑ The import-cost gate runs esbuild and Vite; Next.js payloads are gated where a Next.js app exists.
- ⚑ Pixel threshold is 0. A tolerance hides exactly the regressions this program must not introduce; frozen
  exclusions absorb real noise and are visible.
- ⚑ Run-time benchmarks gate a milestone but are not part of `pnpm test`.

## Execution

```
lane:        tooling
needs:       01 (archive) for the consumer tools; nothing for the Vanguard-side tools
effort:      M to L (nine small scripts, one fixture, one Vitest project, three baselines)
model:       Sonnet-class for the scripts; review by running each against baseline/ and checking it reproduces 00
risk:        low for sizes; medium for pixels (noise) and run-time (variance)
verify:      node agentic-plans/base-library/tools/treeshake-probe.mjs "$PWD" /tmp/vg-probe --check agentic-plans/base-library/baseline/treeshake-2b683654.json
needs-human: looking at the first exclusion list; approving lean targets after the first M1 measurement
```
