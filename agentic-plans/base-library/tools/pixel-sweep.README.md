# pixel-sweep.mjs: the pixel gate (schema `pixel-sweep/2`)

Master plan 02 §4 (BL-G7, BL-G10, risk BL-R3). One tool for three uses: Vanguard stories, rc-webapp stories, Dineful
pages. `node pixel-sweep.mjs --help` prints the commands. Schema 2 is the repair of the 2026-12-16 review
(`reviews/2026-12-16-m0-part2b-codex.md`); finding numbers are cited as (F*n*). Nothing of schema 1 is read: runs,
passes and lists made before schema 2 must be captured again.

| File | What it is |
|---|---|
| `pixel-sweep.mjs` | the tool: `capture`, `remeasure`, `merge`, `blanks`, `freeze`, `compare`, `selftest` |
| `vanguard-captures.mjs` | Vanguard capture list: `index.json` × the five setups (lane F11 owns it) |
| `vanguard-pixel-probe.mjs` | Vanguard probe: applies and asserts the five setups in a static build (lane F11 owns it) |
| `pixel-sweep-selftest-probe.mjs` | test-only probe: wraps a probe and injects one CSS rule (proves the gate is not blind) |

## The model

- A **run** is one side's capture of one build with one recipe. `run.json` is its manifest: role (`control`,
  `candidate`, `diagnostic`), tool sha256, probe path + sha256 + exported hooks + options, list path + sha256, part
  (name, filter, selected ids), gate profile, Playwright, browser version and flags, and the **build**: the sha256 of
  every file of the served root (a tree digest) and, for an external server, the bytes it served for the fingerprint
  paths compared with that tree (F5). A run is refused when its list or probe file no longer matches its manifest.
- A run has passes (`pass-1`, `pass-2` for a control) and each pass has **immutable attempts**: `attempt-0` is the
  screen (all selected ids, `--workers` pages), `attempt-1..3` are one-worker re-measurements of the flagged ids. Each
  attempt directory holds `attempt.json` (bound to the run's digest; pass and attempt numbers; tool sha256; the served
  build read before and after; every record) and its PNGs. Nothing is ever overwritten or refreshed selectively; a
  rule change means capturing the part again (F7, F9).
- **Every reader verifies, nothing is trusted by its label** (F3, F5, F9): `run.json` and every `attempt.json` are
  re-read; records must be unique, from the list's specification for that id (spec digest, story, setup), carry their
  own pass and attempt, agree with their problems (`valid` ⇔ no problem), and a valid record needs settled image
  evidence; the served build must read the same tree digest before and after every attempt, with every read
  successful; every PNG is re-hashed before use; inventories are compared by id and every missing or extra id is
  reported.
- The **screen record** (`screen.json`) holds the flagged ids of a run: for a control, raw differences between pass 1
  and pass 2; for a candidate, raw differences against the control's final records. Raw difference = pixels, size,
  any identity key (identity, requests, page errors, uniformity), validity, or any invalid capture (frozen invalid ones
  included) (F6). **Void when flagged × 20 > the list's total** (the sweep's inventory, for a whole run and for a part
  alike), the same code on both sides, no override; merge and compare also check the sum of the parts' flags against
  that total; a void screen is never read by merge, freeze or compare (F6). (A one-capture isolated part whose capture
  is flagged is therefore not void; a part that flags 1,366 of 2,975 against a list of 14,875 is.)
- **Re-measurement**: every flagged id gets three one-worker attempts on both sides, each side with its own recipe
  (its list, probe and options from its own `run.json`) (F4). For a candidate the control's re-measurement is a run of
  its own (`<candidate run>/control-remeasure/`), bound to the control's digest, its recipe, its served build (tree
  digest checked) and exactly the flagged ids; anything else is refused; there is no overlay of any kind (F1).
- **Verdicts are computed by the readers from the attempts.** A flagged capture is *load-sensitive* only if the screen
  differed and all three one-worker attempts pass on both sides; if any attempt differs it is a difference (F7). The
  compare report lists load-sensitive captures with the screen panel and every attempt, and states their count next to
  the control's own load-sensitive count.

## Profile (F23)

One named profile, `gate`, fixed: external hosts blocked (except approved origins), software raster
(`--disable-gpu`, `--font-render-hinting=none`, `--disable-lcd-text`, `--force-color-profile=srgb`), `Date` starting
at `2026-01-15T12:00:00.000Z` and flowing (callable `Date()`, integral `Date.now()`), `--timeout 30000`,
`--capture-timeout 90000`, settle 20 shots 100 ms apart. Options that change it need `--profile diagnostic`, and a
diagnostic run is never a gate run. Both sides must carry the identical profile.

## A capture is valid only if

Problems are **typed**: `{ class, code, text, signature }`. Classes: `story-error`, `not-ready`, `busy`,
`never-settles`, `page-blocked`, `renders-nothing` (all freezable) and `tool` (never freezable). The signature is the
code plus the text with volatile parts removed (URL origins, asset hashes, numbers) (F10).

- **Readiness** (F13): Storybook phase exactly `finished` (`completed` is not the end in Storybook 10.6; `errored` /
  `aborted` are story errors); a preparing overlay never satisfies the wait; a failure overlay (Storybook error
  display, Vite, Next.js) ends it as a failure; no request in flight and no network event for 300 ms (events reset the
  quiet time, so short requests are not missed); fonts ready; late requests after that are a problem; two animation
  frames must run (a timeout is a problem).
- **Shot mode** (capture field `shot`, recorded in the identity as `identity.shot`, so both sides must agree; never
  exempted). `full-page` (default): Playwright's full-page shot, which resizes the viewport to the page and back on every
  shot; measured stable on Vanguard's stories (a whole control sweep; the textarea story equal in 4 of 4 loads).
  `viewport-once`: the page height is measured once at the list's viewport and the viewport is set once to it (never
  smaller, at most 16,000 px), then plain viewport shots. Pages that react to resize need it: under `full-page` they
  never yield two equal shots (Dineful F9b: 15 resize events in 8 shots; segmented controls toggling from a
  ResizeObserver). It is not neutral everywhere: a Vanguard textarea story settled into one of two images across 4 loads
  after the single resize, which is why it is a per-capture choice and not the default. (`captureBeyondViewport` was
  tried too: it also fires resize events.)
- **At rest by construction**: shots every 100 ms until two consecutive ones are byte-identical (20 at most); the
  capture is that settled shot. Readiness (phase, overlays, busy, attributes, classes, recorded elements, marker,
  fonts, URL) and the probe identity are read again **after** the settled pair and must equal what was read before
  (F13). A page that never settles records what changed between its last two shots (box, pixels, a three-panel image
  inside its attempt, with its sha256) (F22).
- **Uncaught page errors** are recorded by signature and make the capture invalid (`story-error`,
  `uncaught-page-error`) unless the capture has `expectPageErrors: true` or the tag `expects-page-errors` (F13).
- **GIFs**: same-origin `<img>` GIFs are replaced by their first frame; a GIF that could not be frozen (not loaded,
  failed, or a CSS background) is a `tool` problem, counted (F23).
- **Known requests** (F15): `requests` entries `{ url (substring), method (GET), status (2xx), step }`; every matching
  response (by step, method and URL) must have the expected status. Pending response reads are drained before the
  evidence is read; any swallowed exception is recorded and is a `tool` problem; requests matching `ignoreRequests` are
  recorded in `requestsIgnored` (an audit list, counted in the report).
- **Routes** (F17): a `url` capture needs a destination marker (`expect.selector` visible or `expect.text`), a
  successful navigation (non-2xx is a `story-error`), an approved origin (the served origin or `--approved-origin`),
  and a client navigation must go through a link or the router: a history-only transition is refused.
- **Single colour** (F8): the tool records `uniform: { color }` for every image that is one colour, and counts them;
  such a capture is valid only if its id is on the reviewed blank list (`--blank-control`) with that colour. The tool
  does not decide what an intended blank is.
- **Hard limits** (F20): a capture without a result after `--capture-timeout` is classified once the page and the
  browser have been asked: browser not answering → `tool` (`browser-unresponsive`, relaunched, one recovery at a time);
  page answering no script while the browser answers → `page-blocked`; otherwise → `tool` (`capture-hung`). Every
  capture that ran on a browser generation that was replaced is void (`tool`). Cleanup is bounded.

## Lists (F2, F10, F11, F12)

`freeze` writes, into a fresh directory and **only when it succeeds**, a set of files frozen together and bound to one
control run (`lists.json` holds the binding — control run digest, list sha256, inventory, attempt digests, blank list
digest — and the sha256 of each file):

- `exclusions.json`: per capture the **exact** mask (run-length rows) of every pixel that differed between any two
  control images of that id (screen and one-worker attempts of both passes); no tile, no margin (a pixel next to the
  mask fails, deliberately); `area` per capture and in total. A size change between control captures cannot be
  frozen. Identity exemptions per capture and key: the **values** seen on the control (or, for a list-valued key, its
  **members**); a value never seen on the control is a difference. Only `/identity/fonts`, `/requests/fontSha256`,
  `/requests/failed`, `/requests/external` can be exempted; story, setup, look, scheme, emptiness, pins or any probe
  identity never.
- `invalid-control.json`: per capture the class, the normalised signature, the identity that could be read and the
  image sha256 when the class has a defined image (not for `never-settles` / `page-blocked`); a candidate must
  reproduce all of them. Invalid in some control captures only, or with different signatures, or for a `tool` reason:
  the freeze fails.
- `blank-control.json`: the reviewed blank list given to the freeze.

The freeze needs a control run with two distinct complete passes covering the whole list, a non-void screen and all
flagged ids re-measured. `--previous-lists <dir>` (the last approved lists) makes it fail on any added exclusion,
larger or new mask pixels, added identity key or value, or added frozen invalid ("the list may only shrink").
`compare` refuses lists bound to another control run, files that are not the pair recorded in `lists.json`,
non-freezable classes and non-exemptable keys.

## Compare

`compare --control <run> --candidate <run>... --lists <dir> --out <dir>`: the candidate parts together must cover the
control's inventory exactly (every missing and extra id is a row). Both sides need the same tool, probe, hooks, list,
profile, browser and Playwright; a candidate that is the control, has the control role or serves the control's own build
is refused unless `--diagnostic` (then the report says it is not a gate). Statuses that pass: `same-bytes`,
`same-pixels`, `excluded-only` (differences inside the mask only), `invalid-frozen`, `load-sensitive`. Everything else
fails, including `uniform-unapproved` and every `frozen-invalid-*-changed`. The report (`report.json`, `report.html`)
shows every raw difference with a panel (control | candidate | difference; differences inside a mask in orange),
the masked area per capture and in total, the identity exemptions used, per side the effective hooks and the
classified and ignored requests, and the load-sensitive counts.

## Outputs (F19, F24)

Every `--out` must not exist, must lie under an evidence root (`~/Projects/vanguard-packs`, a consumer's `tmp/runs`,
the system temp folder) and must be disjoint from every input; nothing recursive is ever deleted; files are written
atomically and never overwritten; `merge` copies files (the merged control shares no inode with a part); record paths
must stay inside their run. A `--static-dir` build is served through Playwright routing on the fixed origin
`http://pixel-sweep.test` (identical URLs and error texts on both sides, every run): files are resolved by real path and
must stay inside the root.

## Capture list

```json
{ "version": 1, "gate": { "requiredHooks": ["context", "assert"] },
  "defaults": { "viewport": { "width": 1280, "height": 800 }, "fullPage": true },
  "captures": [ { "id": "button--primary@S1", "story": "button--primary", "setup": "S1", "record": ["html", "body"] } ] }
```

| Field | Meaning |
|---|---|
| `gate.requiredHooks` | probe hooks the gate needs; a probe without one is a usage error (F16) |
| `id` | unique; the inventory key on both sides |
| `story` / `url` | Storybook story id (→ `iframe.html?id=…&viewMode=story[&globals=…][&args=…]`) or a page path |
| `globals`, `args`, `setup`, `tags`, `probe` | appended to the story URL / recorded / free data for the probe |
| `expect` | `story`, `url`, `attributes`, `classes`, `text` (visible), `selector` (visible) |
| `record` | elements whose attributes are recorded and compared across sides |
| `steps` | `goto`, `click`, `hover`, `press`, `fill`, `waitFor`, `waitForUrl`, `clientNavigate` (link or router only), `evaluate`, `wait`, `probe`; steps are numbered from 0 (the implicit first `goto` is step 0) |
| `viewport`, `fullPage`, `shot`, `region`, `mask`, `colorScheme` | shot geometry; `shot` is `full-page` (default) or `viewport-once` (pages that react to resize) |
| `allowBusy`, `busySelectors` | busy check off when busy is the subject; extra busy selectors |
| `requests` | `[ "substring" \| { "url", "method", "status", "step" } ]` (F15) |
| `ignoreRequests` | substrings never waited for, recorded in `requestsIgnored` |
| `expectPageErrors` | uncaught page errors are the subject (else they invalidate the capture) |

Unknown fields are refused. An empty list, a duplicate id, or a route capture without a marker is a usage error.
**A consumer's own per-capture data goes under `probe`** (a free object): the tool passes it through untouched to every
hook (`capture.probe`) and it is part of the capture's spec digest (`specDigest` = sha256 of the stable JSON of the
capture with the list's `defaults` merged in), so changing it changes the specification.

## Probe contract

Default export or named exports; every hook is optional unless the list's `gate.requiredHooks` names it.

| Hook | When | Contract |
|---|---|---|
| `setup({ options, outDir, log })` | once per side | return value is `state` |
| `context({ context, capture, state, options })` | per capture | seed, routes, init scripts |
| `page({ page, capture, state, options })` | before the first navigation | |
| `steps.<name>(…)` | `{ "probe": "<name>" }` steps | |
| `assert({ page, capture, state, options, openRequests })` | **twice**: before and after the settled pair | `openRequests`: the requests open at that moment, `[{ url, method, step }]`, including those `ignoreRequests` lets stay open (a loading story's held-open requests); nothing is drained or aborted before the hooks run. Must return `{ problems: [], identity: {}, diagnostics? }`; anything else is a `tool` problem; the two identities must be equal. The list at the second call is also recorded as `openRequestsAtAssert` |
| `classifyFailedRequest({ url, method, headers, failure, resourceType, isNavigationRequest })` | per failed request (awaited) | a non-empty string (label) or `null`; anything else, or a rejection, is a recorded `tool` error and the failure stays compared |
| `teardown({ state })` | once per side (bounded) | |

Problems a probe returns: `{ class, code, text }` with `class` one of the classes above (typed); a plain string is
class `tool`. Identity a probe returns is compared whole, before and after the settled pair, and across sides; it can
never be exempted.

## Commands

```sh
L=<BL>/tools/with-heavy-lock.sh; PS="node <BL>/tools/pixel-sweep.mjs"
# a control, per part (one locked call per part: two passes, screen, three 1-worker attempts per flagged id)
$L "<lane>: control part <p>" $PS capture --role control --list <captures.json> --part <p> --filter '<regex>' \
   --static-dir storybook-static --probe <probe> --probe-opt k=v --build-id-file <archive> --workers 8 --remeasure --out <control>/parts/<p>
$PS merge --out <control>/run --list <captures.json> <control>/parts/*      # full inventory, files copied
$PS blanks --run <control>/run --out <control>/blanks                       # single-colour captures, for a person
$PS freeze --run <control>/run --out <control>/lists --blank-control <reviewed blank list> [--previous-lists <approved>]
# a candidate, per part, against the merged control and its lists (same list file, same tool and probe files)
$L "<lane>: candidate part <p>" $PS capture --role candidate --list <captures.json> --part <p> --filter '<regex>' \
   --static-dir storybook-static --probe <probe> --probe-opt k=v --build-id-file <archive> --workers 8 \
   --against <control>/run --lists <control>/lists --control-static-dir <control static build> --out <candidate>/parts/<p>
# the gate: all candidate parts at once, so the full inventory is checked
$PS compare --control <control>/run --lists <control>/lists --candidate <candidate>/parts/<p1> --candidate … --out <candidate>/compare
```

Each part's screen obeys the 5 % rule on its own ids. The candidate uses the control's capture list file: a candidate
build with other stories is an inventory difference, which needs a new control.

## A run on disk (what a consumer reads)

```
<run>/run.json                      manifest: schema "pixel-sweep/2", role, tool/probe/list sha256, part, profile, build
<run>/screen.json                   flagged ids, total (selection), ruleTotal (list), void
<run>/pass-<n>/attempt-<k>/attempt.json   runDigest (sha256 of run.json), pass, attempt, workers, ids, buildBefore/After, records
<run>/pass-<n>/attempt-<k>/png/*.png      the images (record.file is relative to <run>)
<candidate run>/control-remeasure/  the control's one-worker re-measurement (a run of its own: run.json with remeasureOf)
```

- A **merged** control is the same layout: `run.json` with `part: null` and `mergedFrom: [{ runDigest, part, ids }]`,
  every part's attempts joined per pass and attempt number (`attempt.json.mergedFrom`), files copied, and one
  `screen.json` (the union of the parts' flags; `parts` lists each part's).
- **Coverage check**: `node pixel-sweep.mjs verify --run <run> --list <captures.json>` exits 0 only when the run was
  captured from exactly that list file (sha256), every selected id is captured in every pass, and every record's `spec`
  equals that list's `specDigest` for the id; it prints every missing, extra or changed id. A consumer that checks
  itself reads `run.json` (`list.sha256`, `part.ids`) and `pass-<n>/attempt-0/attempt.json` (`ids`, `records[].spec`)
  — through `loadRun` (exported), which applies all the reader checks.
- **An isolated capture** (one story that can freeze headless Chromium, run in its own process behind a process-level
  deadline) is a part of its own: `capture --role control --list <the same list> --part isolated-<name> --filter
  '^<id>$' … --remeasure --out <control>/parts/isolated-<name>`, merged with the other parts. The tool itself bounds
  every capture (`--capture-timeout` 90 s, then a bounded classification and cleanup of about 25 s; a frozen browser is
  relaunched) and always writes a record (`page-blocked` or a `tool` reason). The process-level deadline must therefore
  be longer than the tool's own bound times the number of attempts (two passes plus three re-measurements per pass:
  8 captures × ~2 min ≈ 16 min for one blocked capture); a process killed by an outer deadline leaves no record, and
  merge then refuses the missing id, as it must.

## Migration from schema 1 (for consumer probes and list tools)

1. `pass.json` is gone: read `run.json` and `pass-<n>/attempt-<k>/attempt.json` (or use `loadRun` / `verify`).
2. Commands start with a mode (`capture`, …); `--role` is required; `--passes` 2 for a control, 1 for a candidate;
   `--against` needs `--lists` (a freeze directory) and `--control-static-dir`/`--control-base-url`; `exclusions`,
   `--exclusions`, `--invalid-control`, `--control-overlay`, `--remeasure-max`, `--fingerprint-path`, `--block-external`
   (always on) and `--browser-arg` (diagnostic only) are gone; unknown options are errors.
3. `--base-url` needs `--served-root` (the directory that server serves); the tool hashes it and checks the server
   serves it. `--static-dir` builds are served on `http://pixel-sweep.test` through routing, not on a local port.
4. Probe problems must be typed `{ class, code, text }` to keep a class other than `tool`; a plain string is `tool`.
5. `assert` runs twice (before and after the settled pair) and receives `openRequests`; it must return
   `{ problems: [], identity: {} }`; its identity must not change between the two calls.
6. `classifyFailedRequest` may be async; return a non-empty string or `null`.
7. Per-capture consumer data goes under `capture.probe`; unknown capture fields are refused; a route capture needs
   `expect.selector` or `expect.text`.
8. `requests` entries may name `method` and `step`; every matching response must be 2xx (or `status`).
9. Uncaught page errors invalidate a capture unless `expectPageErrors: true` or the tag `expects-page-errors`.
10. Single-colour captures need a reviewed blank list (`--blank-control`, schema `pixel-sweep-blanks/1` with
    `reviewed.by` and `reviewed.at`, `ids: { id: { color: [r,g,b,a] } }`).
11. Parts: run each part with the full list plus `--part <name> --filter <regex>`; merge with `merge --list`.
12. Every `--out` must be new, under an evidence root, and disjoint from the inputs.

## Self-test

`node pixel-sweep.mjs selftest [--out <dir>]`: regression cases on synthetic runs in the real format (no browser), one
or more per review finding; exit 1 when a case fails. The browser-level cases use `pixel-sweep-selftest-probe.mjs`:
control and candidate both run it (so the recipes match), the control with `--probe-opt 'match=^$'` (inject nothing),
the candidate with `--probe-opt 'match=<ids>'` (a persistent mark: compare must fail) or with `once=1` added (a mark on
the first capture only: the flagged id must pass as load-sensitive after three one-worker attempts on both sides).
