# `.vanguard` config engine (5.0)

Vanguard 5.0 has three looks: **classic** (Vanguard 4), **designLanguage** (the team design language) and
**default** (the 5.0 overlay). A project chooses a look and tunes single knobs with an
optional `.vanguard/` folder. The co-brand theme CSS (`--fn-*`, `--button-*`, reseller definitions) keeps working
unchanged and is not part of this engine.

The modal family, the drawers, the progress bar, the status badge, the chip, the action bar, the full-screen loader and the
grid and axes of the charts are the exceptions to "classic = Vanguard 4": `Modal`, its header, body and footer, the confirm,
accept, success and error dialogs, `Drawer`, `TextEditDrawer`, `ProgressBar`, `StatusBadge`, `Chip`, `ActionBar`, `Loader`
and the charts' grid and axes carry the accepted design-language styling in classic too. Their knobs have that value as
`classic`, and their rules use the `every-look` mixin (`src/styles/_shared-mixins.scss`); the loader's are plain rules.
The solid red confirm button, the ring loading dialog and a loader veil that follows the theme's `--fn-shadow` are the
default look's only.
The panel of `Menu`, `Select` and `SearchableSelect` takes only the shadow (`menu.paperShadow`): its corners, and the tinted
controls inside a menu or a `Popover` (`card-ground`), are the default look's.
`Skeleton` takes only the 8px corners: classic and **designLanguage** share one grey fill without a shadow, and the fill per
ground (`ground.skeletonFill`, `ground.skeletonShadow`) is the default look's.

`ReviewCard`, `SectionMissing`, `PermissionNotice`, `PageSectionRecommended` with its `RecommendationBadge`,
`CampaignUpsellingTrigger`, `InfoIcon`, `EmptyStateBlock`, `EditableCard`, `HoverableCard`, `SurfaceCard`, `DashboardCard`,
the accent parts (`DesignLanguageAccent`), the empty and error states of `EntityListPage`, `StatusInfo`, `Categories`,
`InsightsSummary`, `AccountInsightItem`, `SubtopicDetails`, `ReputationReviewBoosterSendInvitationModal`,
`ShortenUrlModal`, `BusinessLogoPicker`, `ReputationTopicCard`, `ReputationAtGlanceReport`, `ReputationWidget`,
`ReviewWidget`, `ReputationReviewSourcesList`, `AccountOverviewInsights`, `InsightsReportCard`, `EngagementPostsList`,
`CustomerListTable`, `BudgetUsageSlider`, `PerformanceCard`, `PhoneNumbers`, `ServiceAreas`, `BusinessDirectoriesCard`,
`BusinessDirectoriesList`, `CompetitorsMap`, `VerificationPinInput`, `AiVisibilityOverallCard`, `AiVisibilityPending`,
`AiVisibilitySearchesAndAnswers`, `OnlineVisibilityReportRankings`, `AiVisibilityCategoriesCard`, `CompetitionChart`,
`ConnectionChip`, `CapabilityChip`, `CompetitorBusinessPicture`, `EngagementBoxCard` and `AdPreview` have one set of rules
for every look: their colours and shadows are the variables of `src/styles/_surfaces.scss` (`$bg-card`, `$bg-tint`, `$card-shadow-soft`, …), which
read the look's role, then the theme's colour, then a light and dark pair. Prefer them for the next component. Shared mixins
that are not tied to the design language (`default-look`, `every-look`, `card-ground`, `round-tinted-button`, the empty block)
are in `src/styles/_shared-mixins.scss`; add new ones there.

Fields, buttons, the slider, the checkbox, the switch, the radio, the alert, the notice, tags, floating tabs and the segmented
control go the other way: `Input`, `Select`, `Textarea` with its counter, `ColorPicker`, every other `InputBase` field,
`Button`, `Slider`, `CheckBox`, `Switch`, `RadioButton`, `Alert`, `InfoBox`, `TagList`, `Tabs` with `theme="floating"` and
the segmented `ToggleButtonGroup` look classic under **designLanguage** too, so the `field.*`, `textarea.*`,
`colorPicker.*`, `button.*`, `slider.*`, `checkBox.*`, `switch.*`, `radioButton.*`, `alert.*`, `infoBox.*`, `tagList.*`,
`tabs.*` and `toggleButtonGroup.*` knobs have the classic value there and their rules use the `default-look` mixin.
`switch.smallHeight`, `switch.smallWidth`, `tabs.trackPadding`, `tabs.trackRadius`, `tabs.triggerMinHeight`,
`tabs.triggerPadding` and `tabs.triggerRadius` are read in every look.
`button.mutedFocusRingColor` keeps its design-language value, and classic has the brand colour too: other components read
it for their focus ring through `interactive-focus`.

This file lives here and not under `docs/`: `/docs/` is gitignored and rebuilt by `scripts/generate-agent-docs.mjs`.

## Files

| file | what |
|---|---|
| `knobs.registry.json` | The single source: the DOM switch, token namespaces, components, every knob. Edit this. |
| `knobs.generated.ts` | Generated: knob ids, consumer types, `VANGUARD_PRESET_SWITCH`, the presets' TS part. |
| `vanguard-tokens.generated.css` | Generated: the cascade-layer order and the token declarations (library bundle). |
| `vanguard-tokens.wordpress.generated.css` | Generated: same for the WordPress bundle (classic unless the switch says default). |
| `knobs.baseline.json` | Every knob id ever shipped. Ids are only added. |
| `vanguard-config.ts` | `defineVanguardConfig`, types, `resolveVanguardConfig`. Pure, the `@rankingcoach/vanguard/config` entry. |
| `vanguard-config-context.tsx` | `useComponentDefaults`, `useVanguardBehaviour`, the DOM switch (read / write / follow). |

Regenerate after every registry edit: `node scripts/generate-vanguard-config.mjs` (`--check` fails when stale).

## Three kinds of knob

1. **token**: a CSS custom property. The component reads `var(--<knob>, <classic>)`, where `<classic>` is the exact
   4.x text. Unset = classic, computed on the element itself as before. The default look sets the token on the switch
   element in `@layer vanguard.defaults`. Names: `--vgk-<component>-<thing>` (strict: every `--vgk-*` in `src` must be
   registered), or a name from a registered namespace (`--vgk-role-*`, `--vgk-ground-*`).
   Look tokens live in the namespaces the registry flags with `lookTokens` (`--vgk-role-*` with ids `role.*`,
   `--vgk-ground-*` with ids `ground.*`): unset in classic, declared only under the switch; no other
   namespace may be unset in classic.
   The `--vgk-role-*` role tokens of the design language are knobs with `classic: "unset"`: classic never declares them, the default
   look declares them on `body[data-design-language]` from the registry. The 13 ground tokens
   have their values in the registry too; `card-ground` (`src/styles/_shared-mixins.scss`) points them to the card's values.
   Variables a component sets for its own subtree (e.g. `--status-badge-fill`) are not knobs: they are listed in
   `componentScoped` with the `src` file that sets them, and a gate checks that file sets each and `src` reads it; every
   `var(--vgk-role-*)` in `src` must be a knob.
2. **prop**: a component's default prop. The component calls `useComponentDefaults('<Name>', props)`; the in-code
   default stays as the last resort and must equal the knob's `designLanguage` column. A prop passed on the instance always
   wins.
3. **behaviour**: a flag with no prop of its own, read with `useVanguardBehaviour('<id>')`.

## Adding a knob during the re-look (nothing changes silently)

Two commits per change:

1. **Commit A, knob only.** Add the registry entry with `classic` = the exact current value (token: the literal text
   you wrap; prop: the in-code default; behaviour: today's behaviour) and `designLanguage` = the same value. Wire the source
   (`var(--vgk-…, <classic>)`, `useComponentDefaults`, `useVanguardBehaviour`). Run the generator and
   `node scripts/generate-vanguard-config.mjs --baseline`. Nothing renders differently: the gates prove it.
2. **Commit B, the new look.** Change the `designLanguage` column (plain CSS for tokens, no SCSS `#{}` / `$`). For a prop
   knob also change the in-code default to the new value (the gate checks `source.match` contains `designLanguage`).

Gates (`src/vanguard-config/_knobs-registry.spec.ts`): every knob complete (kind, classic, designLanguage, source); token
source contains `var(<knob>, <classic>)`; every strict-namespace mention registered; no dead token; prop and behaviour
anchors present; generated files current; layer statement first, no `!important`; switch constant matches the
registry; no baseline id disappears without an entry in `knobs.baseline.json` `removed` naming the owner's decision.

Built stylesheet: `node scripts/check-classic-css.mjs <before/vanguard.css> <after/vanguard.css>` strips the token
layers, replaces each `var(--vgk-…, X)` by `X` and requires the result to equal the stylesheet from before the knobs.

## Builder recipe: one component (from `design/g3-knobs-inventory.md`)

Samples: Drawer (token + rule), `flatPage.backLink` (behaviour), `pageSectionRecommended.pictureWidth` (prop).

1. Branch from release/5.0. Your rows: `/Users/a.kott/vanguard-verify/v5/design/g3-knobs-inventory.md` section 1 (knobs)
   and `g3-global-sheet-inventory.part.md` (host sheet line ranges in
   `/Users/a.kott/vanguard-verify/v5/wt/webapp/html/react/src/styles/design-language-global.scss`, read only).
2. Red first: copy or point at the story / spec that asserts the default look (e.g. DrawerLayout "Design Language
   With Footer"); run it headless and see it fail on the host-sheet value (`vitest run --project storybook <dir>`).
3. Token: registry entry `<comp>.<name>`, `var: --vgk-<comp>-<name>`, `classic` = the 4.0 value, `designLanguage` = the
   host sheet value as plain CSS (`var(--vgk-role-…)`), `source.file` = the scss. If it shadows a co-brand theme variable,
   add `cobrandVar` and read `var(<theme var>, var(<knob>, <classic>))`.
4. Rule: in the component's `.module.scss` under `@include every-look { … }`, or `default-look` for the default look only, unlayered (ported MUI CSS is
   unlayered), every value through a knob: `prop: var(--vgk-…, <classic>)`. No `!important`, no `[class*=]`.
5. Prop: optional prop + `useComponentDefaults('<Comp>', inProps)`; in-code default = the default look's value;
   registry `classic` = 4.0 value (the classic preset fills it); `source.match` = `prop = <default>,`. Legacy alias
   props (e.g. Button `shape`) resolve into the knob's prop before the hook.
6. Behaviour: `useVanguardBehaviour('<id>')` replaces a `useHasDesignLanguageAttribute()` branch; registry `classic`
   = off, `designLanguage` = on. Without config it follows the body attribute, so callers see no change.
   The knob can turn the default-look control on in classic, where every role token is unset: each value it shows needs
   a classic fallback, and a focus rule that drops the outline keeps a ring, e.g.
   `box-shadow: var(--vgk-role-ring, 0 0 0 2px var(--p500, #006a85))` (gate `_compiled-knobs.spec.ts`, R1-13 F4). Never
   `outline: none` for that: use `outline: 2px solid transparent` (forced colors drop box-shadow and paint the
   outline), or add an outline in `@media (forced-colors: active)` (R1-15 F2). This holds for every focus rule you
   write, in both looks (default-look rules under the switch included): gate R1-17 F2, older rules frozen in
   `focus-outline-debt.json` (only shrinks; delete the line of a rule you fix).
7. `node scripts/generate-vanguard-config.mjs && node scripts/generate-vanguard-config.mjs --baseline`.
8. Specs: `vitest run --project spec src/vanguard-config <comp dir>` (registry, compiled-CSS, co-brand gates) plus a
   component spec: no config = classic; empty attribute = designLanguage; project override applies; instance prop wins.
9. Stories: the red story green headless, assertion unchanged; no other story in the component dir red.
10. Classic proof: build base and head (`pnpm run build-lib`, `pnpm run build-wordpress`) under the machine lock
    (`mkdir /Users/a.kott/vanguard-verify/gate-ports.lock` + an `owner` file; `rm -rf` it after; headless story/spec
    runs need no lock), then `node scripts/check-classic-css.mjs <base>/dist/vanguard.css <head>/dist/vanguard.css`
    and the same for `dist-wordpress/vanguard.css`; both "identical", 0 `error TS` in the logs.
11. Report: delete the host sheet rows you ported (rc-webapp follow-up), list rows left.

## Modern DataTable row colors

| Knob | Scope | Browser coverage |
| --- | --- | --- |
| `dataTable.selectedRowFill` (`--vgk-data-table-selected-row-fill`) | The hostless default-look dark selection tint. Pinned cells layer it over the opaque surface. | DataTable / Rendering Modes / Hostless Dark Row Contrast |
| `dataTable.rowHoverFill` (`--vgk-data-table-row-hover-fill`) | The modern hover fallback. The hostless default-look dark value mixes in foreground before applying the existing hover strength. | DataTable / Rendering Modes / Hostless Dark Row Contrast |

## Dark-ready pairs (default look only)

A token knob with a `dark` field is a scheme pair: the generator emits `light-dark(<designLanguage>, <dark>)` under the switch,
resolved by the inherited `color-scheme` like the host's `--fn-*` tokens. `designLanguage` supplies the light value (light look
unchanged), classic never reads it, and a paired knob emits even when its light value equals classic. `dark` is a plain
colour literal (no `var()`: the reseller variable stays outermost at the read). `_dark-contract.spec.ts` resolves all
four look × scheme combos and gates `dark-fixed-colour-debt.json` (only shrinks). Recipe: `design/dark-ready-audit.md`.
Raw channel lists (`r, g, b`) add `channels: true`: their dark triplet is declared under the host's scheme switch
(registry `scheme`: `html[data-color-scheme=dark]`, or `=system` while the OS prefers dark), still under the look
switch. A row that keeps one colour in both schemes on purpose is marked with a reason (knob `darkFixed`, registry
`darkFixedSass`); `dark-scheme.generated.md` lists every pair and marker.

## Knob naming (review 4.4; ids and vars are public API from 5.0)

Id = `<component>.<part><State?><Suffix>`, var = `--vgk-<component-kebab>-<rest-kebab>`. The suffix says what the value
paints:

1. `Fill`: background paint of an area (not `Surface`, `Bg`, or `Color` on a filled track or state).
2. `Ink`: text, glyph or icon colour (not `Color`).
3. `Border`: the full border shorthand; `BorderColor` / `BorderWidth`: one part of it.
4. `FocusRing`: the full focus box-shadow; `FocusRingColor` / `FocusRingWidth`: one part of it. `ErrorRing*` likewise.
5. "Ring" means those box-shadow state rings only: spinners are `spinner*`, the radio circle is `outline*`.
6. `Color` stays only for data-series colours (`charts.series*Color`). `dl.*` roles keep their role vocabulary.
7. Shared values come from a role (`var(--vgk-role-accent)`, `--vgk-role-fg`, `--vgk-role-line`, `--vgk-role-tint`, `--vgk-role-ring-color` …), not a
   repeated literal, so one role re-tints the look.
8. A knob no look sets (a consumer override hook) carries `consumerOnly: "<reason>"`.

The 5.0 release candidate uses the final IDs and CSS property names. If you have overrides from an unpublished
5.0 build, use the [knob ID migration table](../../codemods/knob-id-migration.md) to update exact names while keeping the
values.

### Restoring one classic token in the default preset

Check the token's `verifiedAlone` status in [knobs.registry.json](knobs.registry.json). A verified token can use its registered `classic` value in the project's `vanguard.config` CSS layer. The browser test checks that value at a real component reader, with the other default tokens still active. A custom property outside the switch can resolve differently, especially if it depends on an element-local variable.

For `standaloneReason: "companion"`, use the classic preset or configure the related values together. Examples include Switch thumb travel and StatusBadge tone fill and ink. For `failed-unclassified`, `no-observable-effect`, `no-story`, `no-witness`, and `preset-only`, use the classic preset to restore the classic appearance. A `no-witness` status means a story exists and the sweep recorded no usable measurement. Explicit co-brand values still take precedence when the reader defines a theme fallback.

An equal-to-initial witness must show a change from the stock default preset when the override is applied. The comparison cannot distinguish a valid initial outcome from invalid-value fallback. For those flagged rows, invalid-value detection relies on the static known-token and property-type checks.

A registry row must have a status. To verify a token, add the owning Storybook fixture, scheme, state, and computed property to the test witness matrix. Keep an element-local Sass fallback in `source.classicFallback` when the browser-ready classic override differs. The [release gate](../../agentic-plans/mui-upgrade-gates/README.md) runs the one-tab Chromium replay with:

```sh
node node_modules/vitest/vitest.mjs run --project knob-sweep --maxWorkers=2 --no-file-parallelism
```

The `default` overlay can supply `defaultDark` or `defaultDarkFixed`.

## The DOM switch

`knobs.registry.json` `switch` is the one place that says how the looks are selected; the token CSS and the provider
both read it (`VANGUARD_PRESET_SWITCH`).

1. Today (D10 + 1.3 Option A), three presets on the design language's attribute: `{ "element": "body", "attribute":
   "data-design-language", "presence": "designLanguage", "absent": "classic" }` plus the overlay `default` (registry
   `overlays.default`: `{ "preset": "default", "value": "default" }`). Attribute absent = `classic`; present with any
   other value (rc-webapp's flag writes the empty value) = `designLanguage`; value `default` = the Default look (the shadcn-like look:
   design-language structure + the overlay token values). Same in both bundles. `DESIGN_LANGUAGE_BODY_ATTRIBUTE`
   (`src/helpers/is-design-language.ts`) and `$design-language-selector` (`src/styles/_shared-mixins.scss`) are gated
   to be the same switch. Sass for the default look only: `body[data-design-language='default'] …`.
   A provider writes the switch only while it is absent or holds a provider's own write: a host-set value wins, unless
   the config says `ownSwitch: true` (then the provider claims it and restores the host value on unmount).
2. Value mode also works: e.g. `{ "element": "html", "attribute": "data-vg-preset", "presence": null }`, the value names
   the preset, absent = the bundle default (library: default look; WordPress: classic, D7.3). A registry edit plus a
   regenerate; no code change.

Component code that branches on the look: markup with `useHasDesignLanguageAttribute()` from
`src/helpers/is-design-language.ts`, styles with `@include default-look { … }` from `src/styles/_shared-mixins.scss`.

The provider either drives or follows the switch:

1. `config.preset` set: the provider writes the switch while mounted and undoes it on unmount.
2. a config without `preset`: the provider follows the switch as something else sets it (the app's feature flag).
3. no config: the DOM is neither read nor written; components see the bundle preset.

## Precedence

Low to high: Vanguard default look (`@layer vanguard.defaults`) < preset (`@layer vanguard.preset`) < project knobs
(`@layer vanguard.config`) < co-brand theme CSS (unlayered, on `:root`) < instance props.

1. All token declarations, the project's included, sit on the switch element. A custom property set on a closer
   element wins by inheritance whatever its layer, so never set knob tokens on wrappers or story decorators. Vanguard's own ground mixins re-set `ground.*` per element by design.
2. The project's `tokens.css` must start with the full layer statement, or a first `@layer vanguard.config` would make
   that layer the lowest.
3. No `!important` in the layers (it inverts layer order).
4. Vanguard's component rules and its existing `:root` variables (`--x*`, `--shadow-*`) stay unlayered.
5. A knob that shadows a 4.0 co-brand theme variable sits inside it: `var(--buttons-border-radius, var(--vgk-button-radius, 4px))`.
   The reseller's value wins in every preset; the knob applies only where the theme sets nothing. Registry field
   `cobrandVar`; gate `_cobrand-precedence.spec.ts` (theme variable list: `cobrand-vars.json`). Today:
   `button.radius` (`--buttons-border-radius`), `button.cornerShape` (`--button-corner-shape`).
   The same holds for the role tokens that alias a reseller shape variable (`role.ctlRadius`, `role.ctlCorner`, registry
   `cobrandVar`): a project may override the token, but every default-look read is
   `var(--buttons-border-radius, var(--vgk-role-ctl-radius, 999px))` (mixins `control-radius` / `control-corner`),
   so the reseller's value still wins (R1-12 F4; D7.2 decided: faithful port, reseller wins).
6. A host that declares a `--vgk-role-*` token unlayered on `body` beats `@layer vanguard.config`; a project tunes the
   role tokens inside that layer, on the switch element.
7. Default-look rules that override ported MUI CSS (unlayered `:where()`) are unlayered too, scoped by the switch
   (`@include default-look`); their values come from knobs, so the project still tunes them through tokens.
8. Known: switching the provider's `store` prop between undefined and a store still remounts the children (the store
   wrapper is added or removed); `config` keeps the tree stable (R1-10 F4).

## In a consumer

```
html/react/.vanguard/
  vanguard.config.ts
  tokens.css
```

```ts
// .vanguard/vanguard.config.ts
import { defineVanguardConfig } from '@rankingcoach/vanguard/config';

export default defineVanguardConfig({
  preset: 'classic', // 'classic' | 'designLanguage' | 'default'; omit to follow the app's switch (its flag on <body>)
  components: { Button: { size: 'large' } },
  behaviour: { 'button.hoverIconGrow': false },
});
```

```css
/* .vanguard/tokens.css: the first line is required */
@layer vanguard.defaults, vanguard.preset, vanguard.config;
@layer vanguard.config {
  body {
    --vgk-button-radius: 6px; /* where the reseller theme sets no --buttons-border-radius */
  }
}
```

```tsx
// one wrapper for every React root of the app
import '@rankingcoach/vanguard/style.css';
import '../../.vanguard/tokens.css';
import vanguardConfig from '../../.vanguard/vanguard.config';
import { VanguardThemeProvider } from '@rankingcoach/vanguard';

export const AppVanguardProvider = ({ children }: { children: React.ReactNode }) => (
  <VanguardThemeProvider config={vanguardConfig}>{children}</VanguardThemeProvider>
);
```

The `.vanguardrc` file (selective build) is a different thing and stays separate (D7.4).
