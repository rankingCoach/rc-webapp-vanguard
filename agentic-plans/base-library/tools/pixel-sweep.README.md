# pixel-sweep.mjs: the pixel gate (schema `pixel-sweep/2`)

Master plan 02 §4 (BL-G7, BL-G10, risk BL-R3). One tool for three uses: Vanguard stories, rc-webapp stories, Dineful
pages. `node pixel-sweep.mjs --help` prints the commands. Schema 2 is the repair of the 2026-12-16 review
(`reviews/2026-12-16-m0-part2b-codex.md`); finding numbers are cited as (F*n*). The part 2c repair
(`reviews/m0-part2c-codex.md`) is cited as (2c.*n*). Nothing of schema 1 is read: runs, passes and lists made before
schema 2 must be captured again; the 2c changes are listed under **Migration from 5343a9e4** below.

## Known limits (read these first)

The tool re-derives everything it can from the evidence and refuses what does not add up. What it cannot see:

1. **A consistent forgery.** Someone who edits a control image, updates its record hash and the attempt, re-freezes the
   lists from it and hands over the new `lists.json` produces evidence that is internally consistent. Every honest
   accident (an interrupted or resumed run, parts at different times or from different builds, stale or mixed evidence,
   a control that drifted, a changed probe input, a wrong or partial list) is refused; a deliberate rewrite of the whole
   chain is caught only by pinning the approved lists digest (`compare --expect-lists <sha256 of lists.json>`, recorded
   at approval) and by the receipts.
2. **A receipt proves binding, not provenance.** `receipt` hashes the archive file, the install's lock files and the
   output tree at the time it is written; it cannot prove that the output was built from that archive. The lane's build
   step must write it immediately after the build, into the evidence folder, and never re-write it.
3. **Probe inputs are declared, not discovered.** The tool hashes every file a probe declares in `inputs()` and refuses
   undeclared *relative* imports of the probe and of its declared modules. Packages imported by bare name (resolved in
   the repository the tool runs from) and files a probe reads at run time without declaring them are not seen.
4. **Served bytes behind an external server** (`--base-url`) are checked for every same-origin `200` response the page
   receives against the receipted tree. Responses of other origins, redirects and `304`s carry no body to check; a
   static build (`--static-dir`) is served from the tree itself. A response a **service worker** made (point SW) is
   bound through the worker: the browser's own signal says who made it, the worker's script must be a tree file with
   the tree's bytes, and the paths it made are compared between the sides. What the worker's code does with a request
   is the story code's business (tree files too); the tool does not re-run it.
5. **Client navigation** is checked with a nonce in the original document (a reload loses it) and a DOM mutation after
   the click (a history-only update has none). An application that resets part of its own state without reloading is
   not detected.
6. **Animated images** are recognised by content (GIF with more than one frame, APNG, animated WebP) in `<img>`
   elements and in CSS (`background-image`, `mask-image`, `border-image-source`, `list-style-image`, `content`, on
   elements and `::before`/`::after`). `<img>` animations are replaced by frame 0 (`createImageBitmap`, which takes the default image); CSS animations are a
   refusal. `<video>`, `<canvas>` and SVG SMIL animations are left to the settle loop (two identical shots).
7. **A page-blocked verdict** needs two 3-second probes in which the browser opens a context and the page answers no
   script. A page that blocks for exactly the length of one probe is reported as a `tool` stall (never frozen).
8. **Service workers only under `--base-url`.** `--static-dir` serves the build on `http://pixel-sweep.test` through
   the tool's routing. That origin is not a secure context, so `navigator.serviceWorker` does not exist and a story
   that mocks through a worker (MSW) gets no mocks there (measured: F7, 0 of 300; the self-test page shows `no-sw-api`).
   A routed `https://` origin would be a secure context and the worker would start (measured with Playwright 1.65.1),
   but it changes the origin recorded in every run and every URL a probe sees, so it is not done in this round.
   Stories with a service worker are gated with `--base-url <server> --served-root <the static build>`. A same-origin
   `200` made by the worker for a path that is no tree file is class `worker`; a tree path is always compared by bytes,
   whoever answered it.
9. **A `next start` server cannot be swept yet** (Dineful, parked until M5). Measured on Dineful's control build
   (Next.js 16.4.6, 2026-12-16): (a) the start check compares the bytes of `/` with `<served-root>/index.html`, but
   `next start` answers `/` with a `302` to a page rendered on demand, so the run is refused at start; (b) the static
   files are served under `/_next/static/<x>` from `<served-root>/static/<x>` (a different path), so every one of them
   is `served-not-tree`; (c) documents, RSC answers and route handlers are rendered on demand and are no file at all
   (they carry the build's id, `"b":"<BUILD_ID>"`, but the tool has no class for them), and `public/` files come from
   the app folder, outside the build folder. Also: a `/_next/image` request makes the server write into its build
   folder (`cache/images/…`), which breaks a receipt taken before (measured: 5,667 → 5,668 files).
10. **A failed browser close after a failed teardown** (review narrow-a 32; text corrected after narrow check B1,
   which found it described the order the wrong way round): when the probe's `teardown` fails, the tool closes the
   browser first and writes `teardown-failed.json` after. If the close also rejects, the command ends with that error
   (not exit 0) but the marker is not written, so a later reader of the run folder does not see the failed teardown;
   a failed write of the marker is not reported either. No real run has shown it; the attempt files are then
   complete, and only the teardown is unchecked.
11. **Data URLs with parameters are not frozen to frame 0** (narrow-a 37): the animated-image check recognises
   `data:image/<type>;base64,…`; a data URL with a parameter before `;base64` (`data:image/gif;charset=binary;base64,…`)
   is not decoded, so its animation is left to the settle loop (two identical shots, else `never-settles`). Searched
   2026-12-16: no GIF, PNG or WebP data URL with a parameter in the Vanguard, rc-webapp (`html/react/src`) or Dineful
   sources; the 9 parameterised ones in rc-webapp are `data:image/svg+xml;charset=utf-8,…` (not an animation format
   the check reads).
12. **A service worker's script is fetched once per side and URL** (0a14cf55): the bytes checked against the tree are
   those of the first fetch in the run; a server that answers the same script URL with other bytes later in the same
   run is not seen. The tree is receipted and read before and after every attempt, so this needs a server that serves
   bytes that are not its served root's. (Two captures that ask for the same script at the same moment may each fetch
   it; after the first completed fetch the stored hash is used. Narrow check B1.)
13. **Fonts are keyed by path and query, not by origin** (narrow check B1, point 22): two approved origins that serve
   a font at the same path keep one hash, the one fetched last. The fonts of Vanguard and rc-webapp are files of the
   served build, one origin; a font from another approved origin at a path the build also serves is not told apart.

| File | What it is |
|---|---|
| `pixel-sweep.mjs` | the tool: `receipt`, `capture`, `remeasure`, `merge`, `blanks`, `freeze`, `compare`, `verify`, `selftest` |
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
  successful; a fetch of an entry document that throws (no answer at all) is tried again, up to 3 tries on a new
  connection, and `buildBefore`/`buildAfter.fetches` keep the tries and each thrown try's reason (an answer with other
  bytes is never retried); every PNG is re-hashed before use; inventories are compared by id and every missing or extra id is
  reported.
- The **screen record** (`screen.json`) holds the flagged ids of a run: for a control, raw differences between pass 1
  and pass 2; for a candidate, raw differences against the control's final records. Raw difference = pixels, size,
  any identity key (identity, requests, page errors, uniformity), validity, or any invalid capture (frozen invalid ones
  included) (F6). A capture invalid in both passes with the same class and signature is flagged `invalid`; when the
class contains `tool` the reason is `invalid:tool` instead (a tool failure is never confirmed away, see Confirmation).
**No screen is void by count.** `screen.json` records the disagreeing flags (every flag except the ones whose only
reason is `invalid`) as `ruleCount`, the `invalid`-only ids as `confirm`, and `broad` when `ruleCount` × 20 > the
list's total; merge prints the sum of its parts. These are information: every disagreeing flag is re-measured with
one worker, and the 5 % limit applies to the outcome instead (the freeze refuses when the ids it cannot judge are more
than 5 % of the list; see Lists). Measured on rankingCoach's control C0 (2026-12-17): 662 disagreeing flags in 7,680
four-worker captures; of 335 ids re-measured, 190 were equal and valid with one worker.
- **A candidate screen is never void by count** (point D): its flags are differences from the control, and a broad
  difference is the answer, not a broken measurement. `screen.json` records `workers`, `broad` (disagreeing flags × 20
  > the list's total; information only, no verdict reads it) and `remeasured` (true when anything is flagged). Every
  flagged id is re-measured, whatever the count and the workers. `compare` always writes one row per capture, also when
  a candidate's screen record is refused (then every row of that part is its screen capture, marked `unconfirmed`, and
  the verdict is FAIL). The count protects nothing on the candidate side (every flag is re-measured and every
  difference fails).
- **Confirmation (point C)**: a flag whose only reason is `invalid` (invalid the same way twice: control pass 1 and
  pass 2, or candidate screen and the control's frozen entry) is *confirmed*, not re-measured three times per pass:
  - when the screen ran with one worker (both passes for a control), the screen itself is the confirmation: no attempt;
  - otherwise one one-worker attempt in all (control: pass 1 attempt 1; candidate: attempt 1, candidate side only);
  - the confirmation stands only if that attempt is invalid exactly like the screen record (`rawDiff` gives `invalid`
    and nothing else: same validity, class, signature, compared identity and image; so a `never-settles` capture whose
    image moves always escalates); anything else **escalates** the id to the full re-measurement below;
  - a confirmed control id freezes from its one-worker record (`confirmedBy` in the verdict and the freeze counts);
    a confirmed candidate id is judged against the frozen entry, as every frozen-invalid row is.
  `screen.json` records `confirm`; every reader derives the plan again (confirm, first attempt, escalated, rest) from
  the attempts and refuses a run whose attempts cover other ids than the plan (a forged `confirm`, a missing
  confirmation, a confirmation dropped from attempt 1, extra attempts for a confirmed id).
- **Re-measurement**: every other flagged id (and every escalated one) gets three one-worker attempts on both sides, each side with its own recipe
  (its list, probe, declared inputs, options and approved origins from its own `run.json`) (F4, 2c.15). For a candidate
  the control's re-measurement is a run of its own (`<candidate run>/control-remeasure/`), bound to the control's
  digest, **this candidate run's digest and its screen record's sha256** (a re-measurement made for another candidate is
  refused, 2c.2), its recipe, its receipted build and exactly the flagged ids; there is no overlay of any kind (F1).
- **Verdicts are computed by the readers from the attempts**, never read from a record (2c.4): every reader derives the
  screen flags again from the attempts and refuses a `screen.json` that differs; the re-measurement attempts must cover
  exactly the planned ids. **Every attempt that was made counts** (narrow-a 4, 17): a missing attempt refuses the run,
  and an attempt that fails is a difference even when others pass; the order is: control drift → any failing or missing
  attempt → screen tool failure → one-worker screen → load-sensitive. A flagged capture is *load-sensitive* only if
  (a) every re-measured control is still the frozen control (judged against the frozen control under the frozen lists;
  otherwise the row is `control-drifted` and the run asks for a new control, 2c.2; a reviewed judging policy may say
  otherwise, see Compare), (b) the screen ran with more than
  one worker (a one-worker screen is authoritative), (c) the screen did not fail for a `tool` reason, and (d) all three
  one-worker attempts pass on both sides; if any attempt differs it is a difference (F7).
- **A `tool` failure on the screen** (narrow-a 2) is re-measured like any flag. When all three one-worker attempts pass
  on both sides and the control is unchanged, the row is `retried-after-tool-failure`: it passes, it is never counted
  as load-sensitive, and it is counted in `report.json` (`screenToolFailures.candidate`) and on the console. A tool
  failure in any one-worker attempt is a failing attempt. A control whose pass had a tool failure freezes only when its
  one-worker attempts are all clean; it is counted in the freeze counts (`screenToolFailures`) and in
  `screenToolFailures.control` of every compare against it. (Corrected after narrow check B1: this said "clean and
  equal". Clean attempts that disagree among themselves freeze like any unstable control capture, with exactly the
  disagreeing pixels masked, so a candidate that differs only inside that mask passes as `excluded-only`; the mask is
  in the lists a person reviews. And when they are all equal, `compare` counts the capture under
  `screenToolFailures.control` and also under `loadSensitive.control`: read the first, the second counts it twice.) Before this change (b3f5a5bc, 0a14cf55) a frozen-invalid
  id with a screen tool failure and clean retries passed as `load-sensitive`, and a control tool failure was counted as
  load-sensitive; neither was intended. The compare
  report lists load-sensitive captures with the screen panel and every attempt (with its control-continuity status),
  and states their count next to the control's own load-sensitive count.

## Build receipts (2c.1, 2c.13)

```sh
$PS receipt --root <build output dir> --archive <the installed archive> [--install <install dir>] [--label <s>] --out <file>
```

Written by the lane's build step immediately after each build, one per side (control and candidate are separate
builds even when the M0 archives are byte-identical). A receipt (`pixel-sweep-receipt/1`) holds a random `receiptId`,
the archive's path and sha256, the install's lock files (`package.json`, `package-lock.json`, `pnpm-lock.yaml`,
`yarn.lock`, `node_modules/.package-lock.json`, `node_modules/.modules.yaml`, whichever exist) and the output root
with its tree digest. A `control` or `candidate` capture needs `--build-receipt`; the receipt must hold (same output
root, same tree, archive and lock files unchanged) before the run and **before and after every attempt**, or the run
stops with an error. Every attempt records the receipt digest; every reader checks it against the run. A candidate that
re-measures the control also needs `--control-receipt` (the control run's receipt). `compare` decides "the candidate
is the control's own build" by the receipts (same `receiptId` or the same output directory), never by bytes: two
separate builds with byte-identical trees are a valid gate (M0), the control's build under a second receipt is not
(another directory is another receipt's output root only if it was built there). **One candidate is one build**: all
candidate parts given to `compare` (and all control parts given to `merge`) must have the same tree digest, the same
receipt, the same served root and the same own and shared recipe; anything else is refused (2c.1).

## Probe inputs (2c.15) — the contract for probe owners (F11 Vanguard, F7 rc-webapp, F9 Dineful)

A probe used by a `control` or `candidate` run must export `inputs({ options, list })`, which returns

```js
{ shared: { name: '/abs/file', … },   // must be byte-equal on both sides: imported data modules, rule tables, the probe's helpers
  own:    { name: '/abs/file', … },   // belong to one side, may differ between control and candidate (e.g. the candidate's theme sheet from M2 on)
  sharedOptions: ['optionName', …] }  // probe options whose values must be equal on both sides
```

- The tool hashes every declared file (sha256 by name) into `run.json` (`probe.inputs`: `shared`, `own`,
  `sharedOptions`, `paths`). `compare`, the candidate's screen and the control re-measurement refuse two sides whose
  **shared** inputs (by name and hash), shared option values, tool, probe module, hooks, list, profile, browser,
  Playwright or approved origins differ. **Parts of one side** must in addition have equal **own** inputs, equal
  options (all of them), the same build, receipt and served root.
- Every relative import of the probe module (static, dynamic or re-export) and of each declared `.mjs`/`.js` input must
  itself be declared; an undeclared one is a usage error. Declare every data module and CSS file the probe reads.
- Every exported hook must be a function (a `null` or non-function export is a usage error; `steps` is an object of
  functions); `gate.requiredHooks` names hooks that must exist.
- The probe module keeps per-side state in the value `setup` returns, never in module globals: the tool runs the
  control's re-measurement in the same process as the candidate.
- A probe without `inputs` can still be used with `--role diagnostic`.


## Profile (F23)

One named profile, `gate`, fixed: external hosts blocked (except approved origins), software raster
(`--disable-gpu`, `--font-render-hinting=none`, `--disable-lcd-text`, `--force-color-profile=srgb`), `Date` starting
at `2026-01-15T12:00:00.000Z` and flowing (callable `Date()`, integral `Date.now()`), `--timeout 30000`,
`--capture-timeout 90000`, settle 20 shots 100 ms apart. Options that change it need `--profile diagnostic`, and a
diagnostic run is never a gate run. Both sides must carry the identical profile.

**External origins in a record.** `requests.external` lists the origins other than the served one that the page asked
for. A request to the side's own host and port under another scheme (an `http://` page asking `https://` on its own
host, as a service-worker story can) is recorded as `https://<own>` (one marker per scheme), and the same marker stands
for `scheme://host:port` in `requests.failed`, `requestsClassified`, `requestsIgnored`, `swallowed` and page error
signatures. Each side is served on its own port, so the port stays out of the compared identity; that the page asked
its own host under another scheme stays in it. Same-origin requests are recorded by path and query; every other origin
as it is. What is blocked or approved does not change.

## A capture is valid only if

Problems are **typed**: `{ class, code, text, sig?, signature }`. Classes: `story-error`, `not-ready`, `busy`,
`never-settles`, `page-blocked`, `renders-nothing` (all freezable) and `tool` (never freezable). The signature is the
code plus `sig` (when given) or the text, with URL origins and ports, asset hashes, source positions (`:line:col`) and
hex runs of 12 or more removed; **every other digit is kept** (HTTP 404 is not 500, 2c.17). `sig` is the stable part
of a text whose numbers are measurements (a never-settles pixel box, a timing); a probe may return `sig` too. Readers
always recompute signatures from code and sig/text; the failure signature of a capture is the sorted list of its
problems' signatures **with duplicates kept** (two equal errors are not one) (F10, 2c.17).

- **Readiness** (F13): Storybook phase exactly `finished` (`completed` is not the end in Storybook 10.6; `errored` /
  `aborted` are story errors); a preparing overlay never satisfies the wait; a failure overlay (Storybook error
  display, Vite, Next.js) ends it as a failure; no request in flight and no network event for 300 ms (events reset the
  quiet time, so short requests are not missed); fonts ready (`document.fonts.status` must be `loaded` at both reads);
  late requests after that are a problem; two animation frames must run (a timeout is a problem). **Nothing may happen
  from the accepted pair on** (2c.22): a request (not in `ignoreRequests`) that was still open when the first shot of
  the equal pair began, or started at or after it, up to the end of the capture, is `not-ready`
  (`activity-during-settle`, the first URLs in the text). Requests that started and ended during earlier, unequal shots
  are what settling waits out and are allowed; without a settled pair the first shot is the reference. Times are when
  the tool saw the events, so a borderline request counts against the page. A request still open at the end is `not-ready`
  (`open-at-end`); response reads are drained until none is pending (including ones queued while draining).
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
  inside its attempt, with its sha256, padded when the two sizes differ) (F22); a panel that cannot be written is a
  `tool` problem, and every reader re-hashes every panel (2c.36).
- **Uncaught page errors** are recorded by signature and make the capture invalid (`story-error`,
  `uncaught-page-error`) unless the capture has `expectPageErrors: true` or the tag `expects-page-errors` (F13).
- **Animated images** (2c.37): recognised by content, whatever the URL (an extensionless `/image/123`, a data URL):
  GIF with more than one frame, APNG, animated WebP. `<img>` ones are replaced by frame 0 decoded with `createImageBitmap`
  (`record.animated.frozen`); one that cannot be decoded, and any animated image in CSS (elements and `::before` /
  `::after`; `background-image`, `mask-image`, `border-image-source`, `list-style-image`, `content`) is a `tool` problem
  (`animation-not-frozen`). A single-frame GIF is a still image.
- **Known requests** (F15, 2c.22): `requests` entries are a path (`/api/a`) or an absolute URL, or
  `{ url, method (GET), status (2xx; a number or a list), step }`. Matching is exact: the path (and the query when the
  entry has one; and the origin for an absolute entry); `/api/a` is never `/api/another`. Every matching response must
  have an allowed status, and a matching request that failed is a `story-error` even if another one succeeded. Requests
  in `ignoreRequests` still count for known requests and fonts. Any swallowed exception is a `tool` problem; ignored
  requests are recorded in `requestsIgnored`. **Fonts** are recorded as `[path, sha256 of the body]` pairs
  (`requests.fonts`), ignored font requests included.
- **Routes** (F17, 2c.14, 2c.31): a route capture needs a destination marker (`expect.selector` visible or
  `expect.text`) and must end at its **intended URL**: `expect.url`, else its last `goto`/`clientNavigate` step, else
  its `url` — path and query exactly (and the fragment when the intended URL has one). A `goto` that is redirected
  (HTTP, or a different URL after load) is a `tool` problem (`redirected`); non-2xx is a `story-error`; the origin must
  be approved. A `clientNavigate` must go through a link or the router, keep the document (a nonce set before must
  survive: a full reload is `hard-navigation`) and change the content (a URL-only update is `history-only`).
- **Story captures** (2c.14) are the story: no `url`, `expect.url`, `goto` or `clientNavigate`, and `expect.story` (if given) must be the capture's own story id.
- **Selector masks** (2c.14): in a gate run every `mask` selector must be listed in the list's `gate.approvedMasks`
  (`{ selector: reason }`); the report shows them.
- **Single colour** (F8): the tool records `uniform: { color }` for every image that is one colour, and counts them;
  such a capture is valid only if its id is on the reviewed blank list (`--blank-control`) with that colour. The tool
  does not decide what an intended blank is.
- **Hard limits** (F20, 2c.32): a capture without a result after `--capture-timeout` is classified with its context
  still open, by asking the page (3 s) and the browser (a fresh context) at the same time: browser not answering (twice)
  → `tool` (`browser-unresponsive`, relaunched, one recovery at a time); **twice** the page answers no script while the
  browser answers → `page-blocked`; anything else (a browser pause, a page that answers) → `tool` (`capture-hung`).
  The abandoned capture must then end within 15 s (its context is closed; every step checks that it was abandoned) or it
  is `tool` (`late-work`). Every capture that ran on a browser generation that was replaced is void (`tool`). A probe
  teardown that rejects or does not finish in 15 s fails the command (exit 1) and writes `teardown-failed.json`; such a
  run is never read.

## Lists (F2, F10, F11, F12, 2c.3, 2c.16, 2c.17)

`freeze` writes, into a fresh directory and **only when it succeeds**, a set of files frozen together and bound to one
control run (`lists.json` holds the binding — control run digest and root, list sha256, inventory, **the sha256 of every
attempt.json of both passes**, blank list digest — the approval (`firstApproval`, or the digest of the previous
lists), and the sha256 of each file):

- The **authoritative** control captures of an id are the two screen captures when the screen agreed, and the six
  one-worker captures when it flagged the id (a screen-only outlier is never frozen, 2c.16).
- `exclusions.json`: per capture the **exact** mask (run-length rows) of every pixel that differed between the
  authoritative captures of an unstable id; no tile, no margin (a pixel next to the mask fails, deliberately); `area`
  per capture and in total. A size change cannot be frozen (the id is not judged). **Identity exemptions** (2c.3): per
  capture the exempted keys that varied, and the whole **tuples** of their values observed together in one control
  capture; a candidate passes only with a tuple observed on the control (no subset, no new combination; a duplicate
  member makes the id not judged). Only `/identity/fonts`, `/requests/fonts`, `/requests/failed`, `/requests/external` can be exempted;
  story, setup, look, scheme, emptiness, pins or any probe identity never.
- `invalid-control.json`: per capture the class, the full signature (duplicates kept), the **whole compared identity**
  (identity, requests, page errors, uniformity) and the **image** (sha256 and size) whenever the class has one —
  `never-settles` included, with the exact mask of the pixels that moved between the control captures; `page-blocked`
  has none and must have none. A candidate must reproduce all of them (a missing image where the control had one, an
  image where it had none, another identity, another signature: each fails). Invalid for a `tool` reason in every
  authoritative capture: the freeze fails (a harness defect: fix it, never freeze).
- `inconsistent-control.json`: the ids whose authoritative control captures disagree in a way no list above can
  describe. They are **recorded, never judged**: per id the story, setup, `kind`, the problem text and, per
  authoritative capture, pass, attempt, `valid`, class and sha256. The kinds: `partly-invalid` (invalid in some control
  captures only), `invalid-mixed` (different classes or signatures), `invalid-identity-differs`,
  `invalid-image-differs` (except the moving pixels of never-settles), `required-identity-differs` (a required
  identity key, one that can never be exempted, varies), `size-changes`, `image-presence-differs` (an imageless class
  with an image in some captures, or the reverse), `duplicate-members` (in a varying exempted key) and `partly-tool`
  (invalid for a `tool` reason in some authoritative captures only; counted apart from the pages that are themselves
  inconsistent). The freeze still fails, and only, for: a `tool` reason in every authoritative capture, a flagged id
  not re-measured, an unreviewed single-colour capture, **more than 5 % of the list not judged** (entries × 20 > the
  list's total; the tool never silently judges less than 95 % of a list), and everything run-level.
- `blank-control.json`: the reviewed blank list given to the freeze.

The freeze needs a control run with two distinct complete passes covering the whole list, a build receipt, a screen
record and all flagged ids re-measured, and **exactly one of** `--first-approval` or `--previous-lists <dir>` (the last
approved lists). With previous lists it fails on any added exclusion, a mask of another image size, any new mask
pixel (compared in image coordinates), an added identity key or tuple, an added or changed frozen invalid (class,
signature, identity or image), an added inconsistent (not judged) id, or an added or changed reviewed blank ("the lists
may only shrink"). An id that the previous lists did not judge may gain an exclusion, identity exemption or frozen
invalid entry: judging it at all is narrower than not judging it.

Every reader of lists (`compare`, `capture --role candidate`) requires **exactly** the four named files in
`lists.json`, each matching its digest, the binding equal to the control run as it is now (every attempt digest), and
**regenerates the lists from the control's verified attempts**: exclusions, identity exemptions, frozen invalid and the
inconsistent ids must
equal what the control gives now, or the lists are refused (2c.4, 2c.16). `compare --expect-lists <sha256>` pins the
approved `lists.json`.

## Compare

`compare --control <run> --candidate <run>... --lists <dir> --out <dir> [--expect-lists <sha256>] [--diagnostic]`: the
candidate parts together must cover the control's inventory exactly (every missing and extra id is a row) and be one
build with one recipe (2c.1). Both sides need the same shared recipe (see Probe inputs), receipts, and a complete,
checked inventory; a candidate that is the control, has the control role or is the control's own receipted build is
refused unless `--diagnostic`. **A diagnostic is never a pass** (2c.38): it prints `DIAGNOSTIC (not a gate): …`,
`report.json` has `gate: false, verdict: "DIAGNOSTIC"`, and it exits **3** when nothing differs (1 when something
does); a gate prints `PASS`/`FAIL` with `verdict` `PASS`/`FAIL` and exits 0/1. Statuses that pass: `same-bytes`,
`same-pixels`, `excluded-only` (differences inside the mask only), `invalid-frozen`, `load-sensitive`,
`retried-after-tool-failure`. Everything else fails, including `uniform-unapproved`, `control-drifted`, `size-differs` (with a padded
three-panel image) and every `frozen-invalid-*-changed`. The report (`report.json`, `report.html`)
shows every raw difference with a panel (control | candidate | difference; differences inside a mask in orange),
the masked area per capture and in total, the identity exemptions used, per side the effective hooks and the
classified and ignored requests, and the load-sensitive counts. `report.json` also has `frozenInvalidNotCompared`
(rows passed as `invalid-frozen`), `confirmation` (per candidate part: `byScreen`, `byOneAttempt`, `escalated`,
`full`) and `screenToolFailures: { candidate, control }`; the console prints all three.

**Not judged.** An id of `inconsistent-control.json` is still captured on the candidate (a missing or extra id fails
the inventory as always), is never flagged and never re-measured, and its row has the status `not-judged` with the
frozen reason in its notes. Such rows pass; `report.json` counts them (`notJudged`, and `not-judged` in `counts`), the
console prints the number, and `report.html` lists every one. `verify` of a candidate derives these ids from the
control given with `--against`.

**Judging policy** (`compare … --policy <file>`). How rows on ids whose control is unstable and rows whose control
drifted are judged is the owner's decision, so it is a reviewed file, not a rule of the tool; capture, freeze and the
lists do not change with it, and changing it needs no new capture. The file is
`{ "schema": "pixel-sweep-policy/1", "reviewed": { "by", "at" }, "unstableOnControl": "exact" | "not-judged",
"controlDrift": "refuse" | "not-judged", "notJudgedLimitPercent": <above 0, at most 100> }`, every key required, no
other key; anything else refuses the file. Without `--policy` compare is exact and a drifted control is refused, as
above. With `unstableOnControl: "not-judged"`, a row that would not pass on an id whose control verdict is `unstable`
becomes `not-judged-unstable` (passing; a drift on such an id included, without its run problem). With
`controlDrift: "not-judged"`, a `control-drifted` row becomes `not-judged-drift` (passing) and its run problem is not
raised. Every such row keeps what it had (`wouldBe`, pixels, attempts, panel). When the rows not judged for any reason
(`not-judged`, `not-judged-unstable`, `not-judged-drift`) are more than `notJudgedLimitPercent` of the compared rows,
a run problem says so and the verdict is FAIL. A row that fails on a stable control id stays red. `report.json` has
`policy` (path, sha256, content, or `"none: exact"`), `notJudgedByReason` and `unstableOnControl` (ids, passed inside
what was frozen, not judged, inconsistent, failing); the console and `report.html` say the same, and `report.html`
lists every row not judged with what it would have been.

## Outputs (F19, F24)

Every `--out` must not exist, must lie under an evidence root (`~/Projects/vanguard-packs`, a consumer's `tmp/runs`,
the system temp folder) and must be disjoint from every input; nothing recursive is ever deleted; files are written
atomically and never overwritten; `merge` copies files (the merged control shares no inode with a part); record paths
must stay inside their run. A `--static-dir` build is served through Playwright routing on the fixed origin
`http://pixel-sweep.test` (identical URLs and error texts on both sides, every run): files are resolved by real path and
must stay inside the root.

## Capture list

```json
{ "version": 1, "gate": { "requiredHooks": ["context", "assert"], "approvedMasks": { ".live-clock": "live clock, reviewed 2026-12-16" } },
  "inventory": { "kind": "storybook-index", "complete": true, "setups": ["S1"] },
  "defaults": { "viewport": { "width": 1280, "height": 800 }, "fullPage": true },
  "captures": [ { "id": "button--primary@S1", "story": "button--primary", "setup": "S1", "record": ["html", "body"] } ] }
```

| Field | Meaning |
|---|---|
| `gate.requiredHooks` | probe hooks the gate needs; a probe without one is a usage error (F16) |
| `gate.approvedMasks` | `{ selector: reason }`: the only selectors a gate capture may mask (2c.14) |
| `inventory` | `{ kind, complete, setups? }`. A gate run (`control`, `candidate`) needs `complete: true`. `kind: "storybook-index"`: the list's stories must be exactly the `type: "story"` entries of the served build's `index.json`, each with every setup in `setups` (a sample, a subset or a story only in the build never gates; checked per build). `kind: "declared"`: route lists; the list's author declares it complete (2c.14) |
| `id` | unique; the inventory key on both sides |
| `story` / `url` | Storybook story id (→ `iframe.html?id=…&viewMode=story[&globals=…][&args=…]`) or a page path |
| `globals`, `args`, `setup`, `tags`, `probe` | appended to the story URL / recorded / free data for the probe |
| `expect` | `url` (route captures), `attributes`, `classes`, `text` (visible), `selector` (visible); `story`, if given, must equal the capture's `story` |
| `record` | elements whose attributes are recorded and compared across sides |
| `steps` | `goto`, `click`, `hover`, `press`, `fill`, `waitFor`, `waitForUrl`, `clientNavigate` (link or router only), `evaluate`, `wait`, `probe`; steps are numbered from 0 (the implicit first `goto` is step 0) |
| `viewport`, `fullPage`, `shot`, `region`, `mask`, `colorScheme` | shot geometry; `shot` is `full-page` (default) or `viewport-once` (pages that react to resize) |
| `allowBusy`, `busySelectors` | busy check off when busy is the subject; extra busy selectors |
| `requests` | `[ "/path" \| "https://…" \| { "url", "method", "status": n \| [n…], "step" } ]`, matched exactly (2c.22) |
| `ignoreRequests` | substrings never waited for, recorded in `requestsIgnored` |
| `expectPageErrors` | uncaught page errors are the subject (else they invalidate the capture) |

Unknown fields are refused. An empty list, a duplicate id, or a route capture without a marker is a usage error.
**A consumer's own per-capture data goes under `probe`** (a free object): the tool passes it through untouched to every
hook (`capture.probe`) and it is part of the capture's spec digest (`specDigest` = sha256 of the stable JSON of the
capture with the list's `defaults` merged in), so changing it changes the specification.

## Probe contract

Default export or named exports; every hook is optional unless the list's `gate.requiredHooks` names it (and `inputs`
is required for gate runs, see **Probe inputs**). A hook is a function; a `null` export is refused.

| Hook | When | Contract |
|---|---|---|
| `setup({ options, outDir, log })` | once per side | return value is `state` |
| `context({ context, capture, state, options })` | per capture | seed, routes, init scripts |
| `page({ page, capture, state, options })` | before the first navigation | |
| `steps.<name>(…)` | `{ "probe": "<name>" }` steps | |
| `assert({ page, capture, state, options, openRequests })` | **twice**: before and after the settled pair | `openRequests`: the requests open at that moment, `[{ url, method, step }]`, including those `ignoreRequests` lets stay open (a loading story's held-open requests); nothing is drained or aborted before the hooks run. Must return `{ problems: [], identity: {}, diagnostics? }`; anything else is a `tool` problem; the two identities must be equal. The list at the second call is also recorded as `openRequestsAtAssert` |
| `classifyFailedRequest({ url, method, headers, failure, resourceType, isNavigationRequest })` | per failed request (awaited) | a non-empty string (label) or `null`; anything else, or a rejection, is a recorded `tool` error and the failure stays compared |
| `inputs({ options, list })` | once per side, before setup | `{ shared, own, sharedOptions }` (see Probe inputs) |
| `teardown({ state })` | once per side (bounded, 15 s) | a rejection or a timeout fails the command |

Problems a probe returns: `{ class, code, text, sig? }` with `class` one of the classes above (typed); a plain string
is class `tool`. Identity a probe returns is compared whole, before and after the settled pair, and across sides; it can
never be exempted.

## Commands

```sh
L=<BL>/tools/with-heavy-lock.sh; PS="node <BL>/tools/pixel-sweep.mjs"
# right after each build (control and candidate are separate builds)
$PS receipt --root <control>/storybook-static --archive <control archive> --install <control install dir> --out <control>/receipt.json
# a control, per part (one locked call per part: two passes, screen, confirmations, three 1-worker attempts per other flagged id)
$L "<lane>: control part <p>" $PS capture --role control --list <captures.json> --part <p> --filter '<regex>' \
   --static-dir <control>/storybook-static --build-receipt <control>/receipt.json --probe <probe> --probe-opt k=v \
   --workers 8 --remeasure --out <control>/parts/<p>
$PS merge --out <control>/run --list <captures.json> <control>/parts/*      # full inventory, one build, files copied
$PS blanks --run <control>/run --out <control>/blanks                       # single-colour captures, for a person
$PS freeze --run <control>/run --out <control>/lists --blank-control <reviewed blank list> (--first-approval | --previous-lists <approved>)
# a candidate, per part, against the merged control and its lists (same list file, same tool and probe files)
$L "<lane>: candidate part <p>" $PS capture --role candidate --list <captures.json> --part <p> --filter '<regex>' \
   --static-dir <candidate>/storybook-static --build-receipt <candidate>/receipt.json --probe <probe> --probe-opt k=v --workers 8 \
   --against <control>/run --lists <control>/lists --control-static-dir <control>/storybook-static \
   --control-receipt <control>/receipt.json --out <candidate>/parts/<p>
# the gate: all candidate parts at once, so the full inventory and the one-build rule are checked
$PS compare --control <control>/run --lists <control>/lists --expect-lists <approved lists.json sha256> \
   --candidate <candidate>/parts/<p1> --candidate … --out <candidate>/compare
```

No screen is void by count (control or candidate); the 5 % limit is on the ids the freeze cannot judge. Merge refuses parts whose screens differ in being one-worker or
parallel (the confirmation plan depends on it). The candidate uses the control's capture list file: a candidate
build with other stories is an inventory difference, which needs a new control.

## A run on disk (what a consumer reads)

```
<run>/run.json                      manifest: schema "pixel-sweep/2", role, tool/probe/list sha256, part, profile, build
<run>/screen.json                   flagged ids, total (selection), ruleTotal (list), ruleCount, confirm, broad, void (always false); candidate: workers, remeasured
<run>/pass-<n>/attempt-<k>/attempt.json   runDigest (sha256 of run.json), pass, attempt, workers, ids, buildBefore/After, receiptDigest, records
<run>/teardown-failed.json          present only when the probe teardown failed: the run is never read
<run>/pass-<n>/attempt-<k>/png/*.png      the images (record.file is relative to <run>)
<candidate run>/control-remeasure/  the control's one-worker re-measurement (a run of its own: run.json with remeasureOf, forCandidate)
```

- A **merged** control is the same layout: `run.json` with `part: null` and `mergedFrom: [{ runDigest, part, ids }]`,
  every part's attempts joined per pass and attempt number (`attempt.json.mergedFrom`), files copied, and one
  `screen.json` (the union of the parts' flags; `parts` lists each part's).
- **Coverage check**: `node pixel-sweep.mjs verify --run <run> --list <captures.json> [--against <control run>]`
  (`--against` is required for a candidate: its flags are derived against the control, never read) exits 0 only when the run was
  captured from exactly that list file (sha256), every selected id is captured in every pass, every record's `spec`
  equals that list's `specDigest` for the id, every image and panel matches its hash, the screen exists, is not void
  and its flags are the ones the evidence gives (both sides), and every attempt the plan requires exists and covers
  exactly its ids (confirmations, three one-worker attempts per other flagged id and, for a candidate, its control
  re-measurement) (2c.4, narrow-a 4); it prints every missing, extra or changed id. A consumer that checks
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

## Migration from 5343a9e4 (part 2c; breaking changes for F7, F9, F11)

Every run, part and lists directory captured or frozen with 5343a9e4 must be captured and frozen again (the tool
sha256 is part of every recipe, and records now carry fields the readers require).

| # | Old (5343a9e4) | New |
|---|---|---|
| 1 | `capture --role control\|candidate …` without a receipt | `--build-receipt <file>` required (from the new `receipt` command); a candidate that re-measures the control also needs `--control-receipt <file>`; `remeasure` needs `--build-receipt` for a receipted run |
| 2 | `freeze … [--previous-lists <dir>]` | exactly one of `--previous-lists <dir>` and `--first-approval` |
| 3 | `compare --diagnostic` printed `PASS`/`FAIL`, exit 0/1 | prints `DIAGNOSTIC (not a gate): …`, exit 3 (no difference) or 1; `report.json` gains `verdict` |
| 4 | a gate probe without `inputs` | gate probes must export `inputs()` and declare every relative import (Probe inputs); `null` hook exports are refused |
| 5 | gate list without `inventory` | `inventory: { kind, complete: true, … }` required for control and candidate runs (`vanguard-captures.mjs` must write `storybook-index` with `setups`; route lists `declared`) |
| 6 | `requests: ["api/a"]` (substring) | a path `"/api/a"` or an absolute URL, matched exactly; `status` may be a list |
| 7 | story capture with another `expect.story`, a `url`, `goto` or `clientNavigate` | refused (an `expect.story` equal to `story`, as `vanguard-captures.mjs` writes it, is accepted) |
| 8 | `mask` selectors from the list | gate runs need each selector in `gate.approvedMasks` |
| 9 | route capture: URL checked only against `url` | checked against the intended URL (`expect.url`, last `goto`/`clientNavigate`, `url`); a redirected `goto` is a `tool` problem |
| 10 | `requests.fontSha256: [sha…]` in records | `requests.fonts: [[path, sha]…]`; exemptable key `/requests/fonts`; since point C the key is path **and query** (`/font?w=400`), narrow-a 22 |
| 11 | identity exemptions `{ key: { kind: 'values'\|'members', values } }` | `{ keys: [...], tuples: [[...]...] }` |
| 12 | frozen invalid without image for `never-settles` | image sha256, size and moving-pixel mask; whole compared identity |
| 13 | signatures replaced every digit by `#` and deduplicated | digits kept (except ports, source positions, hashes); duplicates kept; a probe may give `sig` |
| 14 | probe teardown failure logged | exit 1 and `teardown-failed.json`; the run is unreadable |
| 15 | parts of one side checked for list/tool only | parts must share build, receipt, served root, options (all) and own inputs |
| 16 | probe module globals for per-side state | state returned by `setup` (the self-test probe now needs `base=<module>` or `base=none`) |

## Changes after b3f5a5bc (points D and SW; nothing removed, no option changed)

| Where | b3f5a5bc | Now |
|---|---|---|
| candidate `screen.json` | `void: true` when flagged × 20 > total; no re-measurement; `compare` wrote no row | `void: false` always, plus `workers`, `broad`, `remeasured`; a candidate run made with b3f5a5bc is refused by the new reader (the tool sha256 is in every recipe anyway) |
| candidate `capture` exit | 1 when void | 1 only when a broad **parallel** screen is not re-measured; 0 when every flagged id is re-measured |
| `compare` rows | none for a void candidate screen | one row per capture always; rows of an unconfirmed screen carry `unconfirmed: true` |
| record (`--base-url`) | same-origin `200` not at its tree path → `served-not-tree` | also class `worker` (non-tree path, made by a service worker); new record field `served: { tree, worker, notTree, workers }`; `requests.worker` (sorted `METHOD /path`) only when a worker made something, part of the compared identity, never exemptable |
| attempt (`--base-url`) | — | `served: { tree, worker, notTree, capturesWithWorker }` and the same counts on the console line |
| new `tool` problems | — | `worker-unbound` (worker responses, no registered worker), `worker-not-tree` (a registered worker whose script is no tree file, another origin, or not the tree's bytes) |

## Changes after 0a14cf55 (point C and review narrow-a)

Runs, parts and lists made with 0a14cf55 are refused (the tool sha256 is in every recipe, and `screen.json` needs
`ruleCount` and `confirm`); capture and freeze again.

| Where | 0a14cf55 | Now |
|---|---|---|
| control re-measurement | 3 one-worker attempts × 2 passes for every flagged id | `invalid`-only flags: none after one-worker passes, else one attempt (pass 1 attempt 1); escalated and other flags: as before |
| candidate re-measurement | 3 attempts + 3 control attempts per flagged id; none for a broad parallel screen | `invalid`-only flags: none after a one-worker screen, else one candidate attempt; other flags and escalated: as before, always |
| `rawDiff` reasons | `invalid` for any same-way invalid pair | `invalid:tool` when the class contains `tool` (never confirmed) |
| 5 % rule | all flags, both sides | control pair only, over the disagreeing flags (`ruleCount`); candidate `broad` is information only |
| candidate `capture` exit | 1 for a broad parallel screen | 0/1 from the capture alone; never 1 by count |
| `compare` statuses | `screen-tool-failure` (fail) for a non-frozen id; frozen ids with a screen tool failure → `load-sensitive` | `retried-after-tool-failure` (pass, counted) when all attempts are clean, for every id; any failing attempt fails |
| `compare` report | — | `frozenInvalidNotCompared`, `confirmation`, `screenToolFailures` |
| `verify` | candidate flags read from `screen.json` | candidate needs `--against <control run>`; flags derived |
| `merge` | — | refuses parts with one-worker and parallel screens mixed |
| `requests.fonts` key | pathname | pathname + query |
| own host and port under another scheme | `https://127.0.0.1:6021` (the side's port) in `requests.external` and in request strings | `https://<own>` (since the fix for rc-webapp's two-port trial) |

## Self-test

`node pixel-sweep.mjs selftest [--out <dir>]`: regression cases on synthetic runs in the real format (no browser; the
hang classification uses a fake browser), one or more per review finding, labelled `2b.n` / `2c.n`; exit 1 when a case
fails. The browser-level cases use `pixel-sweep-selftest-probe.mjs`:
control and candidate both run it (so the recipes match) with `--probe-opt base=<probe module>` or `base=none`, the
control with `--probe-opt 'match=^$'` (inject nothing),
the candidate with `--probe-opt 'match=<ids>'` (a persistent mark: compare must fail) or with `once=1` added (a mark on
the first capture only: the flagged id must pass as load-sensitive after three one-worker attempts on both sides).
