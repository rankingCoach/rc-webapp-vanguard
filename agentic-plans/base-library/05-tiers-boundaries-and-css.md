# 05. Tiers, boundary gate and stylesheet products

§1 (the manifest) is part of M0, because plans 02, 03 and 04 generate from it. The gate and the stylesheets are
milestone M3. Read [`README.md`](README.md) §3 (BL-O4, BL-O7, BL-O11, BL-O12) first.

**Goal:** the three tiers exist as a checked rule, not as folder names, and a host can load the styles of the tiers it
uses, in a form that lives next to its own CSS. rc-webapp's stylesheet does not change by one byte.

## Current state (verified 2026-12-14)

- `src/primitives` is the behaviour layer (16 logic modules, 17 React parts: focus trap, popper, listbox keys, text
  field frame). It is not exported. 53 `src/core` folders import it. It imports upward from two files:
  `react/sx-compat.ts:2` and `react/form/use-legacy-dispatch.ts:2-4` (which reaches `core/VanguardStoreProvider`).
- `src/core` has 139 folders in git (140 directories in the main checkout: `ChromaSquare` is an empty leftover that
  git does not track; corrected 2026-12-15). By real imports: 63 leaf controls, 40 composites, 14 services and providers, 22
  rankingCoach components. 14 two-way import cycles (for example `Modal ↔ StandardModals`, `Modal ↔ CustomModals`,
  `Gallery ↔ Modal`, `Form ↔ _internal`, `Select ↔ _internal`). `Modal/ModalService.tsx:14-22` imports the standard
  modals, the photo carousel and a gallery type.
- `src/core` imports `src/common` from 7 folders: 5 `index.ts` barrels re-export 7 common components (Accordion,
  AnimatedConditional, Avatar, StyledSVG, Textarea) and 2 real imports of `InfoIcon` (`Cropper/Cropper.tsx:4`,
  `Charts/LineChart/LineChart.tsx:3`).
- `src/common` has 197 folders; about 155 are product blocks and about 42 are generic. A gate already keeps stores,
  the SDK, the router and rc-webapp out of it (`scripts/common-boundary.mjs:22-61`, baseline `[]`).
- `package.json` has 346 export keys: the root, `style.css`, `package.json`, and 343 component, helper and Sass
  subpaths, all flat. `exports` is closed (no wildcard). The list is generated from `src/index.ts`
  (`codemods/lib/subpath-plan.mjs:4-8`). rc-webapp has 8,452 import lines in this form.
- One stylesheet. Its order is produced in steps: a first build pass makes the root sheet
  (`VANGUARD_ROOT_CSS_ONLY=1`); `scripts/order-css.mjs:22` keeps that sheet as it is, appends the rules only the full
  build has, then the MUI compatibility block (D15). `scripts/css-eval-order.mjs` predicts evaluation order and says
  itself that it does not model Vite's concatenation or dynamic imports. Order is relied on (`src/index.ts:3-4`).
- Layers: only token defaults are layered. D3 rejected `@layer` for component rules: "Both lose to unlayered host
  element rules like `button { … }`."
- The sheet contains rules a host page can collide with. One element rule: `h3 { margin: 0 }`. Global classes with
  everyday names and no hash or prefix: `.uppercase`, `.tooltip`, `.modal-body`, `.modal-header`, `.modal-footer`,
  `.see-more`, `.option-style` and others (a first scan of the built sheet finds 83 selectors whose only anchor is one
  such class; they come from the 80 SCSS files that are not CSS modules). Generic variables on `:root`: `--0 … --9`,
  `--shadow-small`. With the look switch on, it also sets the font on `html` (`src/styles/root-styles.scss:3-8`).
  It has 611 `!important`. (`.hidden`, `.avatar`, `.chip`, `.disabled` occur only below a Vanguard class and are
  not a problem.)
- CSS module class names are `[local]_[hash:base64:2]` (`vite.config.lib.ts:115-116`). **Two tokens collide in the
  current build:** `container_9N` (`src/core/RichTextEditor` and `src/common/LocationCard/LocationCardSource`) and
  `hr_yd` (`src/common/LocalVisibilityVsCompetitorsContent` and `src/common/WebReputationVsCompetitors`). rc-webapp
  targets module classes by prefix (`[class*="button-container_"]`; between 83 and 94 selector matches in 15 to 19
  files, depending on whether `[class^=` is counted).
- Host knowledge below `common`: see plan 03, "Current state".

## 1. The tier manifest (M0)

`src/tiers.json`, one entry per folder. No folder moves (BL-O11). The initial classification, from the import audit:

**engine** (no look): everything under `src/primitives`.

**primitives** (63)

- Atoms and display: Text, Icon, StyledSVG, SvgImage, Divider, Skeleton, Label, Header, Link, RelativeTime,
  TextHighlighted, Loader, SmallLoader, ListLoader, ProgressBar, ProgressCircle, CircularGauge, ArcGauge, SegmentBar,
  AnimatedNumber, Avatar, AvatarStack, Chip, TrendIndicator, Alert, LineAlert, FrostedGlass, ImgLoader.
- Controls: Button, CheckBox, RadioButton, Switch, Slider, ToggleButton, TogglerWithText, IMaskInput, Input,
  Textarea, Select, StarRating, Tooltip, Popover, Pagination, Breadcrumbs, MenuItem, FlagAdornment, DragAndDropFile,
  TreeView.
- Overlay, motion, structure: AppBar, Toolbar, Snackbar, PopoverModal, FocusTrap, Collapse, Fade, SlideTransition,
  AnimatedConditional, AnimatedSwitchConditional, CardMotion, DateRange, FadeCarouselAuto, FadedCarousel,
  SlideCarousel.

**core** (40 composites and 14 infrastructure folders)

- Composites: Accordion, ActionButton, ActionCard, Autocomplete, AutocompleteWithAnchor, AvatarCheckbox,
  ClipboardText, ColorPicker, CustomDrawers, CustomModals, DataTable, DatePicker, DateRangeInput, DateRangePicker,
  DateTimePicker, Drawer, DropdownMenu, ExportXLS, IconButton, ImgWithLoader, InfoBox, LinkConditional, List,
  ListItem, ListItems, Menu, Modal, PageSection, PhoneNumber, RadioButtonGroup, Rating, RichTextEditor,
  SearchableSelect, StatusBadge, Table, Tabs, TagList, TimePicker, ToggleButtonGroup, VideoPlayer.
- Infrastructure: ComponentContainer, Render, OverlayStacking, GlobalStateComponent, Form, VanguardThemeProvider,
  VanguardStoreProvider, VanguardEnvironment, AssetPreloader, SnackbarRoot, ActionBar, `_internal`, `_showcase`,
  MUIComponentsShowcase. (`ChromaSquare` was listed here by mistake: the directory is empty and not in git. A
  directory with no file in it is not a folder for the manifest or the gate.)
- Marked `integration` (they need a large third-party library and get it as an optional peer under plan 03 §7B):
  RichTextEditor, VideoPlayer, DateRange, ExportXLS, PhoneNumber.

**common**: all of `src/common`, plus 22 folders that sit in `src/core` today: AIAssistant, AIOrb, AiGlow,
BenchmarkGauge, Charts, Notification, NotificationAction, NotificationSource, SocialMediaLink, Gallery,
GallerySummary, FileSelect, Cropper, Documents, IllustrationBlob, LottieAnimationLoader, QuoteContainer, CreditCard,
RcNavLink, RcErrorBoundry, StandardModals, GoogleMaps.

**Generic blocks that belong in core** although they sit in `src/common`: SurfaceCard, Portal, ToggleChip, QrCodeSvg,
StatusPill, SelectionPill, IconBadge, TabCount, ErrorText, ExpandableItem, PercentageDisplay, TrendArrow,
EmptyStateBlock, WaitRing, CardSection. The other candidates were classified one by one on 2026-12-15: 9 more are
tier `core` (TextIcon, InfoText, PageContainer, LiteralSelectOption, MediaCardSkeleton, MediaOptionTiles, StarAverage,
DotsChart, PulsingScore), 24 in total, and 24 stay in `common` with the import that blocks each
([`tiers-review.md`](tiers-review.md) §2 and §3).
A block classified `core` gets a lean entry `…/core/<Name>` wherever its folder sits; its `./common/<Name>` path
stays as the compatible one.

Shared folders get a class per file: `helpers` and `custom-hooks` files are `pure` (any tier may import them) or
`host` (they know rankingCoach: translation, `window.store`, URL rewriting, or they import a `host` file). `services`
and `stores` are `host`, except `services/date.service.ts` and `services/ambient-activity.service.ts`, which know
nothing about rankingCoach and are `pure` (measured 2026-12-15: 97 shared production files, 77 `pure`, 20 `host`).

The classification of a component as product-specific is a judgement by name, assets and services. The manifest is
reviewed by a person once before the gate starts counting.

The manifest also drives the **lean entries** of plan 03: `@rankingcoach/vanguard/primitives/<Name>` and
`@rankingcoach/vanguard/core/<Name>` exist for every folder in those tiers (BL-O7). A component that later changes
tier keeps an alias under its old lean path until the next major.

## 2. The boundary gate (BL-G4)

`tools/tier-boundary.mjs` (in this plan set) and `scripts/_tier-boundary.spec.ts`, modelled on
`common-boundary.mjs`. It reads the manifest and the import graph of production files (the modules reachable from the
build entries: 1,156 files). In M0 it only reports; from M3 it fails on anything new.

Corrected 2026-12-15: the script and its baseline do not live in `scripts/`. That folder is in `files` of
`package.json`, so they would ship in the npm package (6,174 files instead of 6,172), and M0 requires a candidate that
ships exactly what the control ships. The spec stays in `scripts/` (specs are excluded from the package) and runs in
the `scripts` Vitest project. Moving the script to `scripts/` with a negation in `files`, as plan 02 §1 describes for
stable tools, is a packaging change for the owner of `release/5.0`.

| Rule | Today |
|---|---|
| The engine imports nothing above it | 2 files do (4 imports) |
| A primitive imports the engine, infrastructure, `pure` shared files and **other primitives**, without cycles | 4 files import upward |
| Core imports primitives, the engine, infrastructure and `pure` shared files | 6 files import upward (15 imports) |
| Nothing below `common` imports `common` | 7 `src/core` folders do by location; by tier 8 folders do (the 5 barrels plus CustomModals, DateRangeInput, Modal, RichTextEditor, which import folders of tier `common`) |
| No import cycle between folders | 5 entries, the strongly connected components of the folder graph (26 folders): ComingSoonCard + StatisticsBoard; List + ListItem; a modal and media loop of 10 folders with `common/InfoIcon` and `core/Accordion`; a form and input loop of 11 with `primitives/react`; and that form loop widened by `core/VanguardStoreProvider` through type imports. The 15 two-way pairs first listed all lie inside them |
| Third-party imports: engine and primitives `react`, `react-dom`, `imask`, `react-imask`; core adds `date-fns`; an `integration` adds its named library. A package reached through a shared file counts for the importing tier | 66 entries in 45 folders |
| `host` shared files are imported only from `common`, from `src/rc` or through a capability | 49 files (61 imports); plan 03's per-module counts reproduce exactly |
| A `pure` shared file imports no tiered folder (`shared-up`) | 8 files (12 imports) |
| Production code imports nothing outside the tiered and shared roots (`outside`), and every import resolves (`unresolved`); both apply to every production file, wherever it sits | 14 imports from 4 files (2 core files; `src/index.ts` → `styles.ts` and `examples/SelectiveImportExample.tsx`; `src/index-wordpress.ts` → `styles.ts` and 9 `src/wordpress/` files); 1 non-literal `require` |

It starts with today's violations as its baseline (`baseline/tier-boundary.json`: 190 entries on `2b683654`; the
rules for cycles and outside imports were redefined on 2026-12-15 after the independent review, 188 under the first
rules). The baseline may only shrink, and the script cannot bless its own baseline: `--out` may not name it, and from
M3 the gate is `--check --check-against-ref <commit of the last accepted milestone>`, which reads the baseline from
that commit. A new component must have a manifest entry or the spec fails.

Order of repairs, smallest risk first:

1. The 5 barrels in `src/core/*/index.ts` that re-export `common` components: the 7 affected subpaths are produced
   directly from `common` by `build-subpaths.mjs`, and the root barrel keeps exporting the same names. No import path
   changes for any consumer.
2. `InfoIcon` in `Cropper` and `LineChart`: both folders are tier `common` in the manifest, so the rule no longer
   fires. No code change.
3. The engine's two upward imports: `dev-build` and `store-contract` move to `src/primitives/core`; the store
   dispatch shim takes the provider through a parameter.
4. The capability work of plan 03 §3 removes the `host` imports.
5. Delete the five Redux slice files with no importer.
6. Cycles: `Modal ↔ StandardModals / CustomModals / Gallery` first, because `Modal` is in the pilot set. `ModalService`
   gets the standard modals registered by `StandardModals` instead of importing them.

## 3. Stylesheet products

**Built on 2026-12-19 (fast track F1b, `eda1983f`): one layered sheet of the whole of `style.css`**, exported as
`./style.layered.css` (`scripts/layer-css.mjs`, step 4 below applied without the tier projection; `core.css` and
`common.css` are left out by `09-fast-track.md`). Measured by that script on the built sheet, which corrects the
"Current state" above: **four** rules reach host markup, not one (`h3 { margin: 0 }`, the `html` font rule of the
default look, `body.vjs-full-window`, and the bare `video::-webkit-media-text-track-display` rule); they are left out
of the layered sheet and the `h3` and video rules come back under Vanguard anchors. Selectors anchored only by an
everyday class name: 855 occurrences, 198 distinct single-class selectors, by the script's definition (the "83" above
was a narrower first scan). 611 `!important` declarations are inside layers, 35 of them on selectors without a
Vanguard anchor; none was removed. `@keyframes` and `@font-face` sit in the layer, so a host's unlayered definition
of the same name wins; `@property` stays unlayered.

**The host's font (added 2026-12-19, `e6ffb34c`).** The layered sheet does not set the root font. Text that Vanguard
renders itself (`Text`, buttons, inputs, menu items) sets its own font; plain strings a host passes in (the contents
of an accordion, a modal body, a tab panel) inherit the host's root font. With the same root font the two sheets paint
the probed components identically, property by property (`scripts/_layered-css-render.spec.ts`, Chromium). The sheet
also styles class names of everyday form and declares custom properties on the root: 119 bare class names, 44 root
variables, measured on `74f27c24`; they are documented for hosts, not renamed (review R-F1, PROGRESS).

| Sheet | Content | For |
|---|---|---|
| `style.css` | Exactly today's bytes. Gated by hash against the control | rc-webapp, WordPress |
| `theme-default.css` | Default theme (plan 04) | any host with no theme of its own |
| `core.css` | Token CSS, engine, primitives and core tiers. No MUI compatibility block, no unanchored rules | A new host whose own CSS is unlayered |
| `core.layered.css` | Same rules inside `@layer vanguard.components` | A host with Tailwind 4 or other layered CSS |
| `common.css`, `common.layered.css` | The `common` tier, to be loaded after `core` | Hosts that use product blocks |

**How they are built: by projection, not by another build.** A separate Vite pass cannot promise the same rule order
as `style.css`, because that order comes out of the merge in `order-css.mjs`. So:

1. During the build, every CSS rule keeps where it came from: a PostCSS step tags each module's output with its
   source file before the sheets are merged, and `order-css.mjs` carries the tags through (enclosing `@media`,
   `@supports` and `@layer` included).
2. `style.css` is written exactly as today, tags stripped. Its sha256 must equal the control's (BL-G2).
3. `scripts/project-css.mjs` reads the tagged sheet and the manifest and writes `core.css` (rules whose source is in
   the engine, primitives or core tiers, in the same relative order) and `common.css` (the rest, without the MUI
   compatibility block). Rules that both tiers need are defined once, in `core.css`.
4. `scripts/layer-css.mjs` writes the layered variants: every rule not already in a layer goes into
   `@layer vanguard.components`, and one statement comes first:
   `@layer vanguard.theme, vanguard.defaults, vanguard.preset, vanguard.config, vanguard.components;`
5. `exports` gains the sheets.

What a host with Tailwind 4 writes, **as the first layer statement in the CSS it delivers** (a later statement cannot
reorder layers that were already declared):

```css
@layer properties, theme, base, vanguard, components, utilities;
```

`properties` is first because Tailwind 4.3 emits that layer first; a statement that leaves it out would move it above
`utilities`. The statement must follow what the host's Tailwind version emits, so the docs show how to read the
order from the compiled CSS. All Vanguard layers are children of `vanguard`. For normal declarations, Tailwind's reset is then below Vanguard and
Tailwind's utilities above it, so a utility class on a Vanguard element wins without `!important`. The entry fixture
checks this on the CSS that Next.js and Vite actually emit, for a normal and an important utility, for a component in
the page and for one in a portal.

Audits that decide whether `core.css` is safe to load in someone else's page. Each is a `css-stats` metric with a
baseline that only shrinks; the first three must be 0 for `core.css` at the end of M3:

- **Unanchored selectors.** Every rule must be anchored to a hashed module class, a class with a Vanguard prefix,
  a `data-slot` or a `data-vg-*` attribute. The element rule, the everyday-named global classes and the generic
  `:root` variables are left out of `core.css` or rewritten for it under an anchor. A component that relied on one
  of them gets the same declaration under its own class, added in a way that leaves `style.css` byte-identical (a new
  rule would change it, so the replacement lives in a file only the projected sheets include). The Dineful skeleton
  measures what the unchanged sheet does to a host first: its plan predicts lost heading margins from the `h3` rule.
- **Effects on ancestors.** Rules on `html`, `body` or `:root` that are not custom properties (the `html` font
  rule) are left out of `core.css` or scoped to an element the host opts in.
- **`!important` inside a layer.** Among author styles, an important declaration in a layer beats an important
  declaration outside any layer, and earlier layers beat later ones. A host could then override such a rule only with
  inline `!important`. Every `!important` in the core tiers is removed from the layered sheet or justified in a list.
- **Class collisions.** `css-stats` reports class tokens defined by two modules, using the tags. Today: 2, both
  involving `common`. A fixture loads `core.css` and `common.css` together and checks the four components. The cure
  (a longer hash) changes `style.css` and the JS class maps and is BL-O12.

## 4. What stays the same for rc-webapp

- `style.css`: same sha256 as the control. `scripts/check-classic-css.mjs <before> <after>` remains the upstream
  check for classic output; the hash is the stricter gate here.
- Every import path, and what each path does (plan 03).
- The 22 product folders keep their subpaths; only their tier changes.

## 5. Acceptance for M3

- Boundary baseline smaller than at the start, with repairs 1 to 5 done; the pilot set of plan 06 has no violation.
- `closure-check` on the lean entries: no module from `src/common` or `src/rc`, no string `rankingcoach`, no asset
  outside the generated system-icon list (that list goes away in M4).
- `core.css` and `core.layered.css` exist with the first three audits at 0; their sizes are the first budget.
- Vanguard pixel sweep: each story of the engine, primitives and core tiers looks the same with `core.css` as with
  `style.css`, in the three looks.
- rc-webapp loop green; `style.css` hash unchanged.

## Decisions

- ⚑ BL-O7: lean entries carry the tier in the path; today's flat paths stay as they are.
- ⚑ BL-O4: layered sheets are additional products, built by projection.
- ⚑ BL-O11: no folder moves and no rename of `src/primitives` in this program. In documents the folder is called
  "the engine".
- ⚑ The MUI compatibility block is in `style.css` only.
- ⚑ BL-O12: the collisions are reported upstream now; the hash is not changed here.

## Risks

- **A tag is lost in the merge** and a rule lands in the wrong sheet or in none. `project-css.mjs` fails when a rule
  has no tag, and a spec checks that `core.css` plus `common.css` plus the compatibility block contain exactly the
  rules of `style.css`.
- **Leaving an unanchored rule out of `core.css` changes a component.** The pixel sweep with `core.css` against the
  same story with `style.css` finds it.
- **The manifest goes stale** as the active stream adds components. The spec fails on a folder without an entry.

## Execution

```
lane:        vanguard-core
needs:       §1: nothing. §2 and §3: M0; plan 03 §3 for repair 4; sign-off README §8.1 before §3
effort:      S (manifest), M (gate), L (provenance tags, projection, audits), M (repairs)
model:       Opus- or Fable-class implementer; Codex review of the gate rules, of the tagging and of layer-css.mjs
risk:        medium; rc-webapp is protected by the hash
verify:      pnpm exec vitest run --project scripts scripts/_common-boundary.spec.ts
needs-human: review of the manifest; BL-O4 and BL-O12
```
