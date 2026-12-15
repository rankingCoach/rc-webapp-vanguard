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
  "no preview", "preparing"); no visible `[aria-busy=true]` or `[role=progressbar]` unless `allowBusy`; the Storybook
  render finished (after `play`: phase `finished`/`completed`, not `errored`/`aborted`); no request in flight for 300
  ms; every `requests` entry completed; `document.fonts.ready`; the probe's own assertions. An invalid capture fails
  the pass and is never compared (its PNG is kept for inspection).
- **Determinism.** Fresh browser context per capture; `prefers-reduced-motion: reduce`; a stylesheet with
  `animation: none`, `transition: none`, transparent carets (injected at document start and again before the shot);
  `Date` fixed at `--fixed-time` from before the first navigation (`page.clock.setFixedTime`); after readiness two
  real animation frames, then `page.clock.pauseAt` so no timer or rAF runs during the shot; Playwright's
  `animations: 'disabled'`, `caret: 'hide'`; device scale 1, locale `en-US`, timezone UTC; Chromium flags
  `--font-render-hinting=none --disable-lcd-text --force-color-profile=srgb`.
  Measured: a clock paused *before* navigation blocks Storybook (render stuck in `completing`), and a paused clock
  also stops `requestAnimationFrame`; hence fixed during load, paused for the shot.
- **Inventory.** `compare` and `exclusions` fail on a capture id present on one side only.
- **Exclusions frozen from the control.** `--passes 2` (or `exclusions --a --b`) writes `exclusions.json`: per capture
  id the story id, setup, differing pixel count and the differing region as rectangles (16 px tiles merged), or
  `full: true` when the two passes have different sizes. `compare --exclusions` ignores pixels inside those
  rectangles only. Nothing ever recomputes exclusions from a candidate.
- **Build identity.** `--build-id <string>` and/or `--build-id-file <archive or lockfile>` (sha256 recorded), plus a
  fingerprint of `--fingerprint-path` URLs (default for story lists: `/index.json` and `/iframe.html`), taken before
  and after each pass. A changed fingerprint voids the pass. Two passes of one side must have the same identity
  (`exclusions` refuses otherwise); `compare` requires the same Playwright and Chromium build on both sides.
- **Comparison.** Same PNG bytes pass. Otherwise both PNGs are decoded (node:zlib, see below) and every pixel with
  any channel different counts (threshold 0, no anti-aliasing allowance). Per difference a three-panel PNG
  (control | candidate | differing pixels in red). Identity, request lists (failed requests, external hosts, font
  file hashes) and page-error counts must also be equal on both sides.

PNG decoding: done in the tool with `node:zlib` (inflate + unfilter, deflate + `zlib.crc32` to write the panels). No
dependency is added and nothing depends on the consumer's Playwright internals. 8-bit non-interlaced PNGs (what
Chromium writes) are supported; anything else is refused with an error.

Playwright: resolved from the current directory (`playwright`, then `@playwright/test`, then `playwright-core`), so
run the tool from the repository whose pinned version must be used. Version and Chromium build go into every pass.

Servers: `--static-dir <dir>` serves a directory on 127.0.0.1 (random port, or `--port`). `--base-url <url>` uses a
server that already runs (rc-webapp: `python3 scripts/storybook/storybook.py static`, port 6007; Dineful: `next start`).
The tool never starts a Storybook dev server.

Concurrency: `--workers <n>` pages in parallel in one browser (default 1, the stable choice; raise it only after two
passes with that value show no new differences).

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
<out>/exclusions.json        with --passes 2
<out>/compare/report.json    with --against (or the compare subcommand): rows sorted failures first, then by pixels
<out>/compare/report.html    the differences, largest first, with the three-panel images
<out>/compare/diff/*.png
```

Exit codes: 0 pass, 1 gate failure (invalid capture, changed identity, inventory, difference), 2 usage error.

## Vanguard

```sh
node agentic-plans/base-library/tools/vanguard-captures.mjs --index storybook-static/index.json --repo . --out <dir>/captures.json
node agentic-plans/base-library/tools/pixel-sweep.mjs --list <dir>/captures.json --static-dir storybook-static \
  --probe agentic-plans/base-library/tools/vanguard-pixel-probe.mjs --probe-opt vanguardRoot=. \
  --build-id-file <archive.tgz> --out <dir>/pixels --passes 2
```

The five setups and why the probe applies them itself (static builds bundle `.storybook/theming.css`, so the dev
server's switch-off finds nothing) are described at the top of `vanguard-pixel-probe.mjs` and
`vanguard-captures.mjs`.
