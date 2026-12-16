# pixel-sweep.mjs: the pixel gate

Master plan 02 §4 (BL-G7, BL-G10, risk BL-R3). One tool for three uses: Vanguard stories, rc-webapp stories,
Dineful pages. `node pixel-sweep.mjs --help` prints the same contract in short.

Files in this folder:

| File | What it is |
|---|---|
| `pixel-sweep.mjs` | the tool: `capture` (default), `exclusions`, `compare` |
| `vanguard-captures.mjs` | Vanguard capture list: `index.json` × the five setups, with the expected identity and the pins |
| `vanguard-pixel-probe.mjs` | Vanguard probe: applies the five setups in a static build and asserts them |
| `pixel-sweep-selftest-probe.mjs` | test-only probe: wraps a probe and injects one CSS rule (proves the gate is not blind) |

## Rules it enforces

- **Valid captures only.** A capture is valid only when every assertion holds: story id read back from Storybook
  (`__STORYBOOK_PREVIEW__.currentRender.id`) or the URL read back for a page; the expected attributes and classes of
  `html`, `body` or any selector; no failure indicator (Vite overlay, Next.js overlay, Storybook error display,
  "no preview", "preparing"); no visible `[aria-busy=true]` or indeterminate `[role=progressbar]` (no `aria-valuenow`) unless `allowBusy`; the Storybook
  render finished (after `play`: phase `finished`/`completed`, not `errored`/`aborted`); no request in flight for 300
  ms; every `requests` entry completed; Storybook 10.6 phase `finished` (played → completed → afterEach →
  finished: `completed` is not the end), `errored`/`aborted` invalid; `document.fonts.ready`; the probe's own assertions. The identity records the distinct loaded font faces (two sheets
  declaring one face made a duplicate's "loaded" state racy). An invalid capture fails
  the pass and is never compared (its PNG is kept for inspection).
- **Determinism.** Fresh browser context per capture; `prefers-reduced-motion: reduce`; a stylesheet with
  `animation: none`, `transition: none`, transparent carets (injected at document start and again before the shot);
  `Date` starts at `--fixed-time` and flows with the page's clock from before the first navigation (an init script);
  after readiness two real animation frames, then the **settle loop**: shots every `--settle-interval` ms (100) until two
  consecutive ones are byte-identical, at most `--settle-tries` (20); the capture is that settled shot, and a page that
  never settles is invalid ("never settles", class `never-settles`). Threshold 0 is unchanged: this proves rest, it
  tolerates nothing. Every loaded same-origin
  animated GIF replaced by its first frame before the shot (`rec.gifs`: GIFs run on real time, neither CSS nor the
  clock stops them); Playwright's `animations: 'disabled'`, `caret: 'hide'`; device scale 1, locale `en-US`, timezone UTC; Chromium flags
  `--font-render-hinting=none --disable-lcd-text --force-color-profile=srgb`.
  Measured: a clock paused *before* navigation blocks Storybook (render stuck in `completing`); a `Date` fixed for the
  whole load (`page.clock.setFixedTime`, the first version) froze every `Date`-timed animation at frame 0, so ApexCharts
  drew no bars and a story waiting for its chart to settle hung; Playwright's own `clock.install`/`setSystemTime` did
  not advance (181 ms in 25 s). Hence a flowing `Date` from a fixed origin. Readiness + two frames + a paused clock was
  not enough: under machine load the 8-worker screen flagged 1,384 of 2,975 captures (charts mid-animation, the
  Skeleton spring, re-rasterised text); with the settle loop (and the probe holding the Skeleton shimmer) a loaded
  400-capture sample had no pass-to-pass difference (BL/baseline/pixels-2b683654.json). The clock is no longer paused
  for the shot: a fullPage shot of a page taller than the viewport resizes it, and with rAF paused the page's own
  reaction to the resize did not run, so the paused shot differed deterministically from the page at rest.
- **Inventory.** `compare` and `exclusions` fail on a capture id present on one side only.
- **Exclusions frozen from the control.** `--passes 2` (or `exclusions --a --b`) writes `exclusions.json`: per capture
  id the story id, setup, differing pixel count and the differing region as rectangles (16 px tiles merged), or
  `full: true` when the two passes have different sizes. `compare --exclusions` ignores pixels inside those
  rectangles only. Nothing ever recomputes exclusions from a candidate. It also writes `review.html` (pass 1 | pass 2 |
  difference per exclusion, the frozen invalid list with reasons and screenshots) for the owner's review.
- **Identity differences frozen from the control.** `exclusions` also lists, per capture, the identity keys (flat keys of
  `identity`, `requests`, `pageErrors`, e.g. `identity.fonts`, `requests.fontSha256`, `requests.failed`) that differ
  between the two control passes (`exclusions.json` → `identity.entries`). `compare` ignores exactly those keys for
  exactly those captures; any other identity difference fails as before. Measured on 2b683654: 11 captures (a font face
  loaded or not by shot time with identical pixels; Chromium's `net::ERR_INSUFFICIENT_RESOURCES` on a varying set of
  chunks in the all-components showcase); without this, the control compared against itself failed.
- **Evidence is re-read, never trusted by its label.** `compare`, `exclusions`, `merge` and the re-measurement hash
  every PNG they use and fail when its bytes do not match the `sha256` recorded in `pass.json` (status
  `evidence-mismatch`): a PNG replaced or truncated after its pass was written can no longer compare "as recorded".
- **Invalid captures frozen from the control.** A story that is broken in the control's own build cannot be compared,
  and failing the sweep on it would make the gate red forever. `exclusions` freezes into `invalid-control.json`
  (id, story, setup, reason class, problems, screenshot) every capture that is invalid in BOTH control passes with
  the same reason class, and only for the classes that describe the story: `story-error` (Storybook error display,
  render errored, Vanguard ErrorBoundary), `not-ready` (render or network not settled before `--timeout`), `busy`,
  `never-settles` (still moving at rest), `page-blocked` (the page's main thread answers no script), `renders-nothing`. Every other problem is class `tool` (setup, identity, capture threw, …) and is never frozen:
  `exclusions` exits 1 and lists it, as it does for a capture invalid in one pass only. `compare --invalid-control`
  then requires the candidate to be invalid for exactly those ids with the same class (`invalid-frozen`, passes);
  a frozen id that renders on the candidate (`frozen-invalid-now-valid`) or changes class fails, and so does any
  other invalid capture on either side. The list's size is reported; it may only shrink, by refreezing from a new
  control.
- **Screen and re-measurement (`--remeasure`).** Parallel captures are load-sensitive. With `--workers N > 1` and
  `--remeasure`, the N-worker run is a screen: every capture it flags (differs between the two control passes, or
  fails against the control with `--against`; or is invalid) is captured again with 1 worker on both sides, and only
  what still differs counts (an exclusion for the control pair, a failure for a candidate). For a candidate the
  control side is captured again from `--control-static-dir`/`--control-base-url`, whose fingerprint must equal the
  control pass's (`--control-probe-opt` overrides probe options for that side, e.g. `vanguardRoot` of the control
  checkout). Nothing is dropped: a re-measured record keeps its screen record in `rec.screen` (PNG under `png/`, the
  1-worker PNG under `png-remeasure/`), the control pair writes `screen.json` (flagged, load-sensitive, still
  differing), and the compare report has a screen table (`compare-screen/` is the screen's own report). A screen
  could only hide a difference if N workers produced the same wrong picture on both sides; the control measurement
  checks that by comparing the N-worker passes with the 1-worker passes (see `BL/baseline/pixels-*.json`).
- **Build identity.** `--build-id <string>` and/or `--build-id-file <archive or lockfile>` (sha256 recorded), plus a
  fingerprint of `--fingerprint-path` URLs (default for story lists: `/index.json` and `/iframe.html`), taken before
  and after each pass. A changed fingerprint voids the pass. Two passes of one side must have the same identity
  (`exclusions` refuses otherwise); `compare` requires the same Playwright and Chromium build on both sides.
- **Never settles, with the evidence.** A capture that never settles records in `rec.settle.lastChange` what kept
  changing between the last two shots (shot numbers, differing pixels, bounding box, or both sizes) and writes
  `png/<id>.unsettled.png` (shot n-1 | shot n | differing pixels); the problem text carries the box, and the review
  page links the panel. The settle rule itself is unchanged.
- **Known requests** (`requests`): a URL substring must have completed with a 2xx answer; `{ "url": …, "status": n }`
  requires exactly that status. A completed 500 no longer satisfies it.
- **Comparison.** Same PNG bytes pass. Otherwise both PNGs are decoded (node:zlib, see below) and every pixel with
  any channel different counts (threshold 0, no anti-aliasing allowance). Per difference a three-panel PNG
  (control | candidate | differing pixels in red). Identity, request lists (failed requests, external hosts, font
  file hashes) and page-error counts must also be equal on both sides.

PNG decoding: done in the tool with `node:zlib` (inflate + unfilter, deflate + `zlib.crc32` to write the panels). No
dependency is added and nothing depends on the consumer's Playwright internals. 8-bit non-interlaced PNGs (what
Chromium writes) are supported; anything else is refused with an error.

Playwright: resolved from the current directory (`playwright`, then `@playwright/test`, then `playwright-core`), so
run the tool from the repository whose pinned version must be used. Version and Chromium build go into every pass.

External hosts: `--block-external` aborts every request to another host (recorded as failed, equal on both sides).
Use it for Vanguard: two stories load photos from picsum.photos and one loads Google Maps, which made them differ
between runs and sent requests outside the machine.

JavaScript-driven animations (react-spring, Lottie, canvas loops) are not stopped by `animation: none` or the clock.
A probe holds the ones it knows at a defined frame (Vanguard: the Skeleton shimmer at its first frame); any other
that keeps moving is caught by the settle loop as "never settles" and goes to the frozen invalid list with its reason.

Hard limits: `--capture-timeout` (default 3 × `--timeout`): a capture that has not finished is invalid, its context is
closed and the run goes on. The tool then asks the page for a trivial script (3 s): no answer = "page blocked" (class
`page-blocked`, freezable: the story blocks its own main thread in that build, e.g. two Vanguard stories with the design
language look, reproduced in plain Chromium without the tool); an answer = "capture hung" (class `tool`: the tool's own
call is stuck, fix it) (a `page.evaluate` has no timeout of its own; one story
kept a worker and the heavy lock waiting for 86 minutes). A pass stops at once when the browser disconnects; after a hung
capture the tool checks that the browser still opens a context within 10 s and relaunches it when it does not (a story
can freeze headless Chromium as a whole; captures in flight on the old browser fail as tool problems and are re-measured;
`pass.json` → `browser.relaunches`).
`--browser-arg <flag>` (repeatable) adds Chromium flags (recorded in `pass.json`; `compare`, `exclusions` and `merge`
refuse sides with different flags; `remeasure` reuses the passes' flags). **Use `--browser-arg --disable-gpu`** (Vanguard
does): measured on 2b683654, Chromium's GPU raster fell back to software raster for ~1,750 captures of one pass under
machine pressure and recovered later, so 1,362 of 2,971 captures differed between two passes of the same build in every
antialiased edge; the odd captures were byte-identical to a `--disable-gpu` rendering. Software raster has no path to
fall back from. `--remeasure-max` (default max(50, 5 % of the captures)): a screen that flags more is void (the run
fails, nothing is re-measured), because that is a changed rendering, not load noise.

Requests: a failed request whose URL matches `ignoreRequests` is left out of the identity too (Next.js aborts
prefetches, `_rsc=`).

Importing: the CLI parses its arguments only when run as a script, so `decodePng`, `encodePng`, `diffImages`,
`maskToRects`, `threePanel`, `reasonClass`, `checkKnownRequests` and `classifyFailure` can be imported by other scripts.

Self-test: `node pixel-sweep.mjs selftest [--out <dir>]` runs the regression cases on synthetic passes (no browser):
threshold 0, exclusions inside/outside, frozen invalid rules, unfreezable classes, frozen identity keys, re-hashed
evidence (replaced and truncated PNGs), merge refusals, browser flags, known-request status, the classify hook. It exits
1 when a case fails.

Servers: `--static-dir <dir>` serves a directory on 127.0.0.1 (random port, or `--port`). `--base-url <url>` uses a
server that already runs (rc-webapp: `python3 scripts/storybook/storybook.py static`, port 6007; Dineful: `next start`).
The tool never starts a Storybook dev server.

Concurrency: `--workers <n>` pages in parallel in one browser. 1 is the authoritative configuration; more workers
only as a screen with `--remeasure` (above).

Re-measurement in its own run: `remeasure --a <pass dir> --b <pass dir> --out <dir> --list … --static-dir …` applies
the `--remeasure` rule to two passes that already exist (it rewrites them as `--remeasure` would) and writes
`screen.json`, `exclusions.json`, `invalid-control.json`; so passes and re-measurement can be separate locked runs.

Parts: a full sweep is split into parts (`--filter` on the same list) to keep each locked run short; `merge --list`
joins the part pass dirs into one (same build, browser, probe, workers; inventory exactly the list; PNGs
hard-linked), and `exclusions` runs on the merged passes.

## Capture list

```json
{
  "version": 1,
  "defaults": { "viewport": { "width": 1280, "height": 800 }, "fullPage": true },
  "captures": [
    {
      "id": "button--primary@S1",
      "story": "button--primary",
      "globals": "rcTheme:direct-channel;rcColorScheme:light;rcDesignLanguage:off",
      "setup": "S1",
      "expect": {
        "attributes": { "html": { "data-color-scheme": "light" }, "body": { "data-design-language": null } }
      },
      "record": ["html", "body"],
      "tags": ["dev", "test"]
    },
    {
      "id": "settings@1440-dark@after-nav",
      "url": "/admin/settings",
      "colorScheme": "dark",
      "viewport": { "width": 1440, "height": 900 },
      "steps": [{ "goto": "/admin/emails/auth-password-reset" }, { "clientNavigate": "/admin/settings" }],
      "expect": { "classes": { "html": { "dark": true } }, "text": ["Settings"] },
      "region": "main[data-page-shell]",
      "mask": ["iframe"],
      "requests": ["/api/settings"]
    }
  ]
}
```

| Field | Meaning |
|---|---|
| `id` | unique; the inventory key on both sides |
| `story` / `url` | Storybook story id (→ `iframe.html?id=…&viewMode=story[&globals=…][&args=…]`) or a page path / URL |
| `globals`, `args` | appended to the story URL as given |
| `setup` | a name; recorded; the probe decides what it means |
| `expect.story` / `expect.url` | identity read back; default: the requested story, or the requested path + query |
| `expect.attributes` | `{ "html" \| "body" \| <selector>: { attr: "value" \| null (absent) \| true (present) } }` |
| `expect.classes` | `{ "html" \| "body" \| <selector>: { class: true \| false } }` |
| `expect.text`, `expect.selector` | visible text that must exist; a selector that must exist |
| `record` | elements whose attributes are recorded (not asserted) and must be equal on both sides; use it for stories that pin their own globals |
| `steps` | `goto`, `click`, `hover`, `press` (+`selector`), `fill` + `value`, `waitFor`, `waitForUrl`, `clientNavigate`, `evaluate`, `wait`, `probe` (+ any fields). Without a leading `goto` the tool hard-loads `story`/`url` first. `clientNavigate` clicks `a[href=url]`, else `next.router.push(url)`, else `history.pushState` + `popstate`, then waits for the URL |
| `viewport`, `fullPage`, `region`, `mask`, `colorScheme` | shot geometry; `region` clips to the first match; `mask` paints over; `colorScheme` is emulated media |
| `allowBusy`, `busySelectors` | the busy check is skipped when the busy state is the subject; extra busy selectors |
| `requests`, `ignoreRequests` | URL substrings that must have completed; URL substrings never waited for (long polls) |
| `tags`, `probe` | free data for the probe (Vanguard reads `tags` for `renders-nothing`/`expects-error`, `probe` for the setup) |

## Probe contract (`--probe <module>`)

Default export or named exports; every hook is optional. Options come from `--probe-opt key=value` (repeatable) and
`--probe-options <file.json>`.

| Hook | When | Use |
|---|---|---|
| `setup({ options, outDir, log })` | once per run, before the first pass | start a mock API, read theme files; the return value is `state` |
| `context({ context, capture, state, options })` | per capture, fresh `BrowserContext` | seed a session (`addCookies`, `addInitScript` for `localStorage`), `context.route` for API mocks, init scripts that apply a setup before the app renders |
| `page({ page, capture, state, options })` | per capture, before the first navigation | `page.route`, dialogs, permissions |
| `steps.<name>({ page, capture, step, state, options })` | for `{ "probe": "<name>", … }` steps | states that need code (hold a request, open a select, hover past a delay) |
| `assert({ page, capture, state, options })` | after readiness, before the shot | return `{ problems: string[], identity: object }`; any problem makes the capture invalid; `identity` must be equal on both sides |
| `teardown({ state })` | once at the end | stop what `setup` started |
| `classifyFailedRequest({ url, method, headers, failure, resourceType, isNavigationRequest })` | per failed request | return a label for a failure the probe can prove harmless; classified failures go to `rec.requestsClassified` (recorded, never compared, counted per capture, per pass and in the compare report); anything else (or a hook that throws) stays a compared failure |

A probe may export `classifyFailedRequest`; classified failures are recorded in `requestsClassified`, never compared.
Do not use `ignoreRequests` for `_rsc=`: it also hides failed navigations.

Minimal probe:

```js
// html/react/scripts/vanguard-base/pixel-probe.mjs (rc-webapp; a sketch, not the real one)
export async function assert({ page, capture }) {
  const s = await page.evaluate(() => ({
    scheme: document.documentElement.getAttribute('data-color-scheme'),
    strato: document.querySelector('link#rc-active-theme')?.getAttribute('href') ?? null,
    stratoLoaded: !!document.querySelector('link#rc-active-theme')?.sheet,
    dl: document.body.hasAttribute('data-design-language'),
  }));
  const problems = [];
  const want = capture.probe ?? {};
  if (want.strato && (!s.strato?.endsWith('/rc-themes/strato/strato.css') || !s.stratoLoaded)) problems.push('strato sheet not loaded');
  if (!want.strato && s.strato) problems.push('unexpected strato sheet');
  if (want.dl !== undefined && s.dl !== want.dl) problems.push(`design language ${s.dl}, expected ${want.dl}`);
  return { problems, identity: s };
}
```

## Outputs

```
<out>/pass-<n>/pass.json     meta (identity before/after, Playwright, Chromium, viewport, clock, probe, counts)
                             + per capture: valid, problems, identity, sha256, width, height, bytes, ms, requests, pageErrors
<out>/pass-<n>/png/*.png     one per valid capture
<out>/pass-<n>/png-remeasure/ 1-worker re-captures of what the screen flagged (rec.file points here, rec.screen.file to png/)
<out>/exclusions.json        with --passes 2
<out>/invalid-control.json   with --passes 2: captures invalid in both control passes, same freezable class
<out>/review.html, review/   exclusions (three panels) and frozen invalid captures, for a person
<out>/screen.json            with --passes 2 --remeasure: flagged by the screen, load-sensitive, still differing
<out>/compare/report.json    with --against (or the compare subcommand): rows sorted failures first, then by pixels
<out>/compare/report.html    the differences, largest first, with the three-panel images (and the screen table)
<out>/compare/diff/*.png
<out>/compare-screen/        with --against --remeasure: the screen's own comparison
<out>/control-remeasure/     with --against --remeasure: the control side re-captured with 1 worker
```

Exit codes: 0 pass, 1 gate failure (invalid capture, changed identity, inventory, difference), 2 usage error.

## Vanguard

```sh
node agentic-plans/base-library/tools/vanguard-captures.mjs --index storybook-static/index.json --repo . --out <dir>/captures.json
node agentic-plans/base-library/tools/pixel-sweep.mjs --list <dir>/captures.json --static-dir storybook-static \
  --probe agentic-plans/base-library/tools/vanguard-pixel-probe.mjs --probe-opt vanguardRoot=. \
  --build-id-file <archive.tgz> --out <dir>/pixels --passes 2
```

The five setups, and the static-build shim the probe adds (it recreates the dev server's
`<style data-vite-dev-id=".../.storybook/theming.css">` so `withoutStorybookTheme`, the Host theme toolbar and stories
that look the stock sheet up behave as under `storybook dev`), are described at the top of `vanguard-pixel-probe.mjs`
and `vanguard-captures.mjs`. The control of M0 and the command for a candidate sweep: `BL/baseline/pixels-2b683654.json`.

Self-test of the gate: `pixel-sweep-selftest-probe.mjs` wraps the Vanguard probe and injects a 4 px magenta square
(`--probe-opt base=<vanguard probe>`); a candidate captured with it must fail. `once=1` injects only on the first
capture of an id (an emulated load-sensitive capture: the screen flags it, the re-measurement must not), `match=<re>`
limits it to some ids; with `--against --remeasure`, give `--control-probe-opt 'match=^$'` so the control side is
not injected too.
