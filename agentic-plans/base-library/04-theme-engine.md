# 04. Theme engine and default theme

Milestone M2. Read [`README.md`](README.md) §3 (BL-D2, BL-D4, BL-D5, BL-O2, BL-O3, BL-O8) first.

**Goal:** the theme engine that rc-webapp uses lives in Vanguard. A project writes a short theme file; Vanguard ships
a default; the list of variables a project may set is published and checked. The 84 partner themes of rankingCoach
compile to the same files with the same bytes as today.

## Current state (verified 2026-12-14)

**In rc-webapp (`html/theming/`)**

- `default-theme.scss` (832 lines): `getDefaultTheme($overrides)` builds a Sass map of 449 literal keys
  (`$colors` 78, `$email` 59, `$review-booster` 7, `$typography` 5, `$icons` 1, `$buttons` 88, `$header` 136,
  `$functionalColors` 29, `$semanticColorsCharts` 24, `$sideNavMenu` 21, `$aiColors` 1), merges the overrides, runs
  the palette generators and `applyDarkOverrides`.
- `mixins.scss` mixes both Sass systems: `@use "generate_palette" as *` and
  `@use "generate_palette_lightness_change" as *` (lines 1, 2), then `@import "helpers"`, `"btn_def"`, `"font_def"`,
  `"logos"` (lines 7, 20 to 22). It holds `resolveThemeValue` (133-223), which replaces references such as
  `--fn-bg-cta: --p500` at compile time (the emitted `:root` block has no `var()`), `rc_rgba` markers, `oklchFrom`
  (59-61), `ld(light, dark)` (45-47), the function `generateThemeVariables` (393-442) and the emitting mixin of the
  same name (251-343, `$generateDark` false for every theme).
- `_generate_palette.scss` forwards 13 modules from `generators/` (lines 8 to 20). `_font_def.scss` and
  `_modifiers.scss` import each other's helpers with `@import`.
- 84 themes with source under `definitions/`; a theme overrides a median of 10 keys. A compiled theme has 1,068
  custom properties (653 values and 415 `-rgb` twins), 830 utility class rules and 9 `@font-face` rules.
- Build: `npx gulp vanguard-theme-build` (`build-tools/tasks/vanguard/vanguard-theme.js:18-69`): gulp-sass 5.1.0 with
  sass 1.79.6, called without extra load paths; all themes at once; then twig partial extraction, minification and a
  font copy for the Design Studio. Output sits next to the sources and is gitignored. Errors are logged, not thrown,
  so a failed theme can leave the run "green" with a file missing. No script compares output between two commits.
- Two known defects that the output contains today: `mixins.scss:419` looks up `--base-ado` while the theme defines
  `--ado-base`, so the "ado" product palette is never generated; `throwErrorIfExtraProps` is never called, so unknown
  keys pass silently.
- `html/theming` imports nothing from the Vanguard package. It imports spacings, a media mixin and font URLs from the
  legacy `html/vanguard`.

**In Vanguard**

- Component SCSS reads 185 distinct theme variables at 2,523 places; 1,425 with a fallback, 1,098 without. No global
  rule defines any of them.
- `src/vanguard-config/cobrand-vars.json` is a frozen copy (11 to 12 December) of the 575 names rc-webapp declares.
  `cobrand-role-theme-reads.generated.json` lists the 39 theme variables the role tokens read.
- Only the `default` look is proven to work with no theme (`src/vanguard-config/_hostless.spec.ts`,
  `hostless-debt.json` rows `[]`). `classic` and `designLanguage` read the theme bare. Some generated tokens read a
  theme variable bare even in the `default` look and are valid only by being invalid: `--dl-accent-theme-color`
  reads `--p500-rgb` with no fallback (`src/vanguard-config/vanguard-tokens.generated.css:53`).
- With no preset, `defaultPreset()` returns `classic` (`vanguard-config.ts:51-55`, pinned by
  `_vanguard-config.spec.tsx:59`); a nested provider with no config inherits its parent's
  (`VanguardThemeProvider.tsx:29-45`). The config README (line 164) says `default` for the library bundle.
- Storybook's host theme is `.storybook/theming.css` (3,705 lines, not shipped). Test host themes:
  `src/test-utils/host-themes/host-themes.ts:26`. `scripts/refresh-rc-themes.mjs` compiles six rc-webapp themes into
  `.storybook/rc-themes/`.
- The layer statement `@layer vanguard.defaults, vanguard.preset, vanguard.config;` is written by
  `scripts/generate-vanguard-config.mjs:28` into the token CSS, which is part of `style.css`.
- Five SCSS files are already exported through `exports`, so shipping Sass is established.

## Design

**Engine and defaults are separate.**

- The *engine* is the mechanism: reference resolution, `rc_rgba`, `oklchFrom`, `ld`, the palette generators, font
  definitions, the emitting mixin. It moves to Vanguard unchanged in behaviour.
- A *defaults map* is a set of values. Vanguard owns a neutral one for the contract keys. rc-webapp keeps its own
  (today's `getDefaultTheme` values, including header, logo, email and product keys) and passes it to the engine.

**Two entries, because two kinds of caller exist.**

```scss
// Modern entry. A project without history (Dineful): contract keys only, neutral defaults underneath.
@use '@rankingcoach/vanguard/theme' as vanguard;
@include vanguard.theme((
  --p500: #013c2d,
  --fn-fg: #0b1113,
  --buttons-border-radius: 12px,
), $dark: true);
```

```scss
// Legacy entry. Same member names, same import order and the same global visibility as html/theming has today,
// so rc-webapp's default-theme.scss and its 84 themes compile unchanged.
@import '<path to the package>/theme/legacy/mixins';
```

**Nothing here changes `style.css`.** The default theme ships as its own sheet, `theme-default.css`, with its own
layer statement. `scripts/generate-vanguard-config.mjs` and the token CSS inside `style.css` are not edited. The
reason is specific: a variable the rc theme does not define falls back to the literal written at the read site
today; a default inside `style.css` would replace that literal for rc-webapp.

**The contract is generated.** A variable is in the contract when a component in the engine, primitives or core tier
reads it and it is neither a knob (`--vgk-*`), a role (`--dl-*`) nor local to the component.

## Work

### 1. Contract list

`scripts/generate-theme-contract.mjs` (with a spec in the `scripts` project):

1. Parse every `var(--x…)` read in `src/**/*.scss` and in TS inline styles; resolve Sass-built names where a loop
   builds them (`--button-#{$type}-…`).
2. Classify each variable by the tiers that read it (tier manifest, plan 05 §1, available from M0), by family, by
   kind of value (colour, RGB triplet, dimension, font, other) and by whether each read has a fallback.
3. Write `src/theme/contract.generated.json` and `docs/theme-contract.md` (shipped): name, family, kind, tiers, bare
   reads, meaning. Meanings come from a hand-written `src/theme/contract.meta.json`; a variable without one fails the
   spec.
4. Export it as `./theme-contract.json` so checkers in other repositories can read it.

### 2. Lift the engine

1. **Find the real file set by following imports**, not from a list: start at `html/theming/default-theme.scss` and
   one partner theme, follow every `@use`, `@forward` and `@import`. Expected: `mixins.scss`, `_helpers.scss`,
   `_btn_def.scss`, `_font_def.scss`, `_logos.scss`, `_modifiers.scss`, `_generate_palette.scss`,
   `_generate_palette_lightness_change.scss`, the 13 files under `generators/`, and whatever they reach in the legacy
   `html/vanguard`.
2. **`mixins.scss` is split, because it cannot move whole.** Its lines 7 and 20 to 22 import `helpers`, `btn_def`,
   `font_def` and `logos` by bare name, and `_btn_def.scss` and `_logos.scss` hold rankingCoach values. A copy inside
   the package would look for them next to itself. So: the import list at the top stays in rc-webapp's
   `html/theming/mixins.scss`, in today's order, with the mechanism files pointing into the package and `btn_def` and
   `logos` staying local; everything below the import list moves to `theme/legacy/_engine.scss`, which imports
   nothing that is rankingCoach's. `_logos.scss`, `_btn_def.scss`, `_modifiers.scss`, `_overwrites.scss`,
   `default-theme.scss` and the 84 themes do not move.
3. Copy the mechanism files, without editing, into `theme/legacy/`. Record the rc-webapp commit in a header comment.
   Every file there must resolve all of its own imports inside the package. Check, with a fixture theme compiled both
   ways: no member became private, no rule is emitted twice, `url()` strings and font paths are byte-equal, the
   `@font-face` output is the same.
4. `theme/_index.scss` is the modern entry: it `@forward`s a namespaced API (`theme`, `default-theme`, `emit`) built
   from the same files.
5. Add `theme` to `files`; add `./theme` to `exports` with a `sass` condition. Sass tools that resolve from a load
   path ignore `exports`; that is what gulp-sass does.
6. **How rc-webapp finds the files.** Three toolchains compile the themes there: the gulp task (legacy Sass API, no
   load path, `build-tools/tasks/vanguard/vanguard-theme.js:36`), the app's own Vite build
   (`html/react/src/services/theme-loader.service.ts:33`) and Storybook (`.storybook/preview.tsx:21`). A path relative
   to the importing file, `../react/node_modules/@rankingcoach/vanguard/theme/legacy/…`, resolves the same way in
   all three. ⚑ default: that relative import, because it changes no build tool. The alternative is `includePaths` in
   the gulp task plus a Vite setting, which needs the owner's agreement.
7. Both known defects are kept as they are. Fixing `--base-ado` changes compiled themes and is a separate change in
   rc-webapp with its own visual sign-off.
8. Compatibility spec: the module compiles with sass 1.79.6 (rc-webapp) and with the version this repo uses.
   Deprecation warnings are listed, not fixed, in this step.

Modernising the internals to `@use` is a second step behind the same gate, not part of M2's exit.

### 3. Neutral defaults and `theme-default.css` (BL-O2)

1. `tools/hostless-values.mjs` reuses the resolver model of `_hostless.spec.ts`. For every contract variable it
   collects, per look and per colour scheme, the value each read site uses today when no theme is loaded: the
   fallback, or "invalid" for a bare read.
2. A variable gets a neutral default only when defining it **cannot change paint** in the hostless `default` look:
   every read site has a fallback and all fallbacks resolve to the same value in light and in dark. Otherwise it is
   left undefined in the `default` look and may get a value scoped to the looks that need it
   (`body:not([data-design-language])` for `classic`). Bare reads that are valid only by being invalid (the
   `--p500-rgb` case) are never filled for the `default` look.
3. Values that are not colours (RGB triplets, dimensions, fonts) cannot use `light-dark()`; their dark values go
   under `:root[data-color-scheme='dark']` and the system-preference rule, as the channel knobs do today.
4. `theme/_defaults.scss` holds the result. `scripts/generate-default-theme.mjs` compiles it to
   `src/theme/theme-default.generated.css`, which starts with its own statement
   `@layer vanguard.theme, vanguard.defaults, vanguard.preset, vanguard.config;` and puts every rule in
   `vanguard.theme`. A host that loads it must load it before `style.css` or any other Vanguard sheet for the
   statement to set the order; the pixel sweep checks both load orders and the docs name the right one.
5. Export `./theme-default.css`.

Rule the result must satisfy: **with `theme-default.css` on and off, the hostless `default` look is pixel-identical
in both colour schemes.** Checked by the Vanguard pixel sweep (02 §4), the hostless specs and the 83 hostless
stories.

### 4. Every look stands alone

Extend `_hostless.spec.ts` with a second host model, "theme-default loaded", evaluated for `classic` and
`designLanguage`. Its debt file starts with whatever does not resolve and only shrinks. Add `themeDefault` to
`src/test-utils/host-themes/host-themes.ts`. Exit: debt for all three looks is empty, or each remaining row has a
recorded reason.

### 5. The stand-alone look (BL-D5, BL-O3)

No change to `defaultPreset()` in this program. The quick start for a new host is three lines and names the look:
the stylesheet, `theme-default.css` or its own theme, and
`<VanguardThemeProvider config={defineVanguardConfig({ preset: 'default' })}>`. A story mounts exactly that and
checks first paint: the `body` attribute is set before the first component paints, or the docs say to set the
attribute in the HTML. Whether an omitted preset should mean `default` is put to the owner of `release/5.0`
(README §8.5).

### 6. Dark mode for hosts that use a class

Dineful and `ddd-admin-ui` hosts switch with `.dark`; Vanguard reads `color-scheme` (`light-dark()`) and
`html[data-color-scheme]`. No Vanguard change is needed if the host sets both; with `next-themes` that is
`attribute={['class', 'data-color-scheme']}` (`enableColorScheme` is already the default in the version Dineful
uses, so only the attribute is missing there). Document it; add a story that mounts under
`.dark` + `data-color-scheme="dark"` and checks three components, including one rendered in a portal.

**Corrected from a measurement in Dineful (2026-12-16, Next.js 16.4.6 with Turbopack; Dineful `PROGRESS.md` of that
day).** "No Vanguard change is needed if the host sets both" does not hold for a host whose bundler lowers
`light-dark()`. Lightning CSS rewrites every `light-dark(A, B)` of Vanguard's sheet (236 in `dist/vanguard.css`, none
left in the host's built CSS) to `var(--lightningcss-light, A) var(--lightningcss-dark, B)`, and defines those two
switches only where it compiles a `color-scheme` declaration. `next-themes` sets `color-scheme` inline, which the
bundler never sees, so every such value is invalid in the host: the default look's accent computes to nothing and
the primary button has no fill. A host can repair it with one compiled rule (`color-scheme: light` under its scope,
`color-scheme: dark` under its dark selector), which is what the Dineful pilot does today. M2 must remove the need:
either the sheets a host compiles carry scheme-keyed values (`[data-color-scheme]`, as the channel knobs already
do, §3.3) instead of `light-dark()`, or Vanguard ships its own `color-scheme` declarations under its switch. The story
of this section is not enough to prove it: the Next.js 16 (Turbopack) case of plan 03's entry fixture also reads the
computed fill of a primary button in both schemes.

### 7. Checker

`vanguard theme-check <compiled.css>`: every contract variable that has a bare read in the look the host uses is
defined; listed foreground and background pairs meet WCAG AA (pairs ported from rc-webapp's
`scripts/theming/check_theme_contrast.py`); unknown `--fn-*`, `--button-*` and palette names are reported (the check
`throwErrorIfExtraProps` was meant to do).

### 8. rc-webapp becomes a caller (in the loop, BL-G9)

Described in the rc-webapp plan; the Vanguard side only has to make it possible:

1. Control: run the real `npx gulp vanguard-theme-build` on a clean tree; copy every produced file (84 × `.css` and
   `.min.css`, the twig partials, the copied fonts) to the evidence folder of the rc-webapp plan, with a list of
   paths.
2. Candidate: the mechanism files in `html/theming` become one-line imports of `theme/legacy/…` from the installed
   package, `mixins.scss` as described in §2.2; `default-theme.scss` keeps its maps and public names. Run the same
   task.
3. Compare the **list of files** first, then `diff -r`. Both must be identical. The 84 theme chunks of the customer
   app's own build must be identical too.

From this milestone on, rc-webapp's source needs a Vanguard that has the engine, and the control archive (upstream)
has none. The control side of the loop therefore runs rc-webapp with its theme files from before the caller change,
in a separate worktree. The rc-webapp plan describes it (its §5.3).

### 9. What a host theme could not reach (measured in Dineful, 2026-12-16)

A provisional theme was written by hand in Dineful on the unchanged archive of `2b683654`: 82 variables (5 theme
variables, 48 look roles, 29 knobs) mapped onto the host's tokens, on a gallery of 36 specimen groups and 5 opened
overlays. Of 1,426 themeable
declarations that match those specimens, 310 (21.7 %) resolve through a mapped variable, 497 read a Vanguard variable
the mapping did not set, and 619 are literals with no handle (an upper bound: it counts classic MUI rules that the
default look overrides). Computed paint with the theme on against off, 519 elements: text colour changed on 500,
background on 62 of 64, border colour on 35 of 35. The contract list of §1 and the engine must close these gaps, in
this order of weight:

1. `light-dark()` under a bundler that lowers it (§6, corrected above).
2. The default look sets the font on the host's root: `@layer vanguard.defaults { :where(html:has(> body[data-design-language=default])) { font-family: var(--text-typeface, …) } }`.
   A host must define `--text-typeface` on `<html>` while every other variable lives on `<body>`. One element for
   every variable, and no rule on the host's root in a look.
   Corrected on 2026-12-19 (fast track F1b and F1c, `eda1983f`, `26d8f6b1`): this holds for the flat sheet
   (`./style.css`) only. `./style.layered.css` leaves that rule out, so a host that imports the layered sheet sets
   its own font on its own root and gives Vanguard's components theirs with `--dl-font-sans` on the switch element;
   the host theme template (`docs/theme/host-theme.template.css`) says both.
3. Variables are read on the switch element (`body[data-design-language]`) and overlays are portalled to `<body>`,
   so a theme cannot be scoped to a subtree. A documented scope element, or portals that inherit from the provider.
4. No type knob for field labels (`.MuiInputLabel-root` and the outer label: 16 px regular; the field knobs cover the
   value text only).
5. No fill knob per tone for `Alert` (border, ink and icon only).
6. `LineAlert` of type info uses the accent; the look has no info role.
7. `Tooltip` has no knob of its own: it reads `--fn-bg-dark` and `--fn-fg-on-dark`, names with a wider meaning.
8. The modal veil is a literal (`--dl-overlay-color: oklch(0 0 0)` at 50 %).
9. Shadows can only be replaced whole: the `--dl-sh-*` values and two knobs are complete lists with literal colours.
10. Ported MUI base rules carry literal colours (`.MuiInputBase-root`, `.MuiSlider-root`, `.MuiLinearProgress-…`,
    `.MuiPaginationItem-root`, a selected tab). The default look overrides them today; where an override is missing
    they paint MUI blue with no handle.
11. Found beside the theme, for plan 06: `ModalService.closeEv()` without an id closes nothing; Escape closes a
    service modal only with `closeOnEsc` and `onClose`; `Button.targetRef` is typed for React 18 refs; `Loader` is a
    full-page veil with no inline form; `DatePicker` cannot hide "Optional"; `Alert` and `LineAlert` take a string
    and translate it themselves, with no way to pass translated text.

Evidence: `~/Projects/vanguard-packs/runs/dineful/theme-preview/final/` (`inventory.txt`, `inventory.json`,
`preview.json`, screenshots); the mapping is Dineful `apps/web/scripts/vanguard-pilot/vanguard-theme.map.json`.
That run also shows that run-time references (`hsl(var(--token))`) set directly on Vanguard's variables follow the
host's dark mode with no generated dark values, which BL-D4 (values resolved at compile time) does not allow for;
asked in the decision inbox (`tema-dineful-referinte-runtime`).

## Decisions

- ⚑ BL-O2: neutral defaults that leave the hostless `default` look unchanged. Alternative: rc-webapp's
  `getDefaultTheme` values as Vanguard's default. It would make a hostless Vanguard look like rankingCoach and change
  the hostless stories and specs; it is a design choice, not a technical one.
- ⚑ The default theme is its own sheet. `style.css` is not touched.
- ⚑ A legacy entry for rc-webapp and a modern entry for new projects, over the same files.
- ⚑ `.storybook/theming.css` stays for now. Generating it from the engine is a clean-up after M2.

## Risks

- **A byte changes, or a theme silently fails to compile.** BL-G9 compares the file list and the bytes of the real
  task's output.
- **The mixed `@use` and `@import` chain behaves differently from a package path** (a module loaded twice, a private
  member, a rebased `url()`). The fixture in §2.3 is written before the 84 themes are touched.
- **rc-webapp's theme build now depends on an installed package.** `build-tools/deploy.js:36-53` runs the theme
  build in parallel with the React builds and installs nothing itself; the install happens in the CI step before it.
  That order must be confirmed with the CI owner before the caller change leaves the `-radu` branch.
- **No single neutral value exists for many variables.** They stay undefined in the `default` look; `classic` and
  `designLanguage` get scoped values; the debt list shows what is left.

## Execution

```
lane:        theme
needs:       M0 (tier manifest, pixel sweep); sign-off on the new exports (README §8.2)
effort:      M (lift and entries), M (contract), L (neutral defaults and the hostless extension), S (checker)
model:       Opus-class implementer; the file-and-byte comparison, the pixel sweep and the hostless specs are the reviewers
risk:        medium (partner themes), contained by BL-G9
verify:      pnpm exec vitest run --project spec src/vanguard-config/_hostless.spec.ts src/vanguard-config/_knobs-registry.spec.ts
needs-human: BL-O2; the list of variables with no single neutral value; BL-O3
```
