# Tier manifest: what the reviewer has to decide

`src/tiers.json` (plan 05 §1) was written on 2026-12-15 from plan 05 §1 and checked against the real imports of
`release/5.0-radu` (product source `2b683654`). The format and the gate rules are documented at the top of
`agentic-plans/base-library/tools/tier-boundary.mjs`. Plan 05 §1 says the manifest is reviewed by a person once before the gate starts
counting (M3). This page lists every place where that person has to look: the judgement calls, the places where the
code contradicted the plan, and the candidates left open.

"Production files" in everything below means the modules reachable from the build entries (`src/index.ts`,
`src/index-wordpress.ts` and the `./common/<Name>` entries): 1,156 files. Stories, specs, fixtures and folders that
nothing exports are not counted.

## 1. What matched the plan exactly

- The four lists of plan 05 §1 for `src/core` name 63 primitives, 40 composites, 15 infrastructure folders and 22
  folders of tier `common`. No name is listed twice, and together they are the 140 directories of `src/core` in the
  main checkout. One of them, `ChromaSquare`, is an empty directory left on this machine: git does not track it, a
  fresh checkout does not have it, and the gate on the packed archive failed on it (2026-12-15). It is not in the
  manifest. `src/core` therefore has 139 folders, 14 of them infrastructure. The manifest follows the plan's lists for
  the other 139; no `src/core` folder changed tier.
- The 15 generic blocks of `src/common` named for tier `core` all exist and are tier `core`.
- `src/primitives` is the engine: two entries, `primitives/core` and `primitives/react` (the manifest has one entry
  per direct child folder of each tiered root; the engine is not split further).
- `integration` is set only where plan 05 §1 sets it, with the packages the folder really imports:
  RichTextEditor (`lexical`, `lexical-toolkit` and nine `@lexical/*` packages), VideoPlayer (`video.js`,
  `videojs-youtube`), DateRange (`react-date-range`), ExportXLS (`file-saver`, `xlsx`), PhoneNumber
  (`libphonenumber-js`).

## 2. Generic blocks added to tier `core` (plan: "about 27 classified during the work")

Moved to `core` because the name and content are generic and the folder imports nothing a core folder may not
(no host file, no package outside react / react-dom / imask / react-imask / date-fns, no common folder):

| Folder | Why |
|---|---|
| `common/TextIcon` | Icon + text row; `core/Textarea/index.ts` already re-exports it |
| `common/InfoText` | Info icon + text |
| `common/PageContainer` | A `ComponentContainer` with a data-slot |
| `common/LiteralSelectOption` | Select option that renders literal text |
| `common/MediaCardSkeleton` | Skeleton for a media card |
| `common/MediaOptionTiles` | One exclusive choice as a row of tiles |
| `common/StarAverage` | Value + five stars |
| `common/DotsChart` | 100-dot percentage chart, no chart library |
| `common/PulsingScore` | Score disc |

Total generic blocks in tier `core`: 24 (15 from the plan + these 9). Each gets a lean entry `…/core/<Name>` in M1;
moving one back to `common` before M1 costs nothing.

## 3. Generic candidates kept in `common`, with what blocks them

These look generic but import something a core folder may not. Each can move to `core` after the named blocker is
removed (or the reviewer accepts it).

| Folder | Blocker |
|---|---|
| `InfoIcon` | `react-spring`; imported by core Accordion, Charts, Cropper |
| `DashboardCard`, `HoverableCard`, `AccountInsightItem` | import `common/InfoIcon` |
| `EditableCard` | imports `common/GeneratedWithAIPill`, `common/InfoIcon` |
| `FlatPage` | `lucide-react` |
| `SplitDialog` | `translation.service`, `lucide-react` |
| `DrawerLayout`, `FileDrop` | `translation.service` |
| `VerificationCodeInput`, `VerificationPinInput` | `useFormConfig` (host by closure, §5) |
| `StackedImagesPreview` | `react-spring` |
| `ChartLegendLine`, `LineChart` | built on `core/Charts`, which is tier `common` (apexcharts) |
| `PageSectionLoading` | the asset map (`use-dynamic-import`); `core/AnimatedConditional/index.ts` re-exports it |
| `ListPage`, `EntityListPage` | large list frameworks with many common dependencies |
| `EditModalFullscreenOnMobileOnly` | a workaround for `deviceService` in Modal; product-specific use |
| `SearchInput` | Google Places search (rc-webapp model) |
| `GeneratedWithAIPill`, `PermissionNotice`, `Tutorial` | product meaning (AI label, account rights, onboarding) |
| `common/PageSection` | rankingCoach's app-wide section (content column cap); same name as `core/PageSection` |
| `FotoPreview` | social-post preview (`platform: "x"`) |

That is 9 added and 24 kept open: 33 candidates, against the plan's "about 27".

## 4. Folders whose tier or marker is not obvious

| Folder | Manifest | Note |
|---|---|---|
| `common/QrCodeSvg` | core | Plan: core. Imports `uqr` (QR encoder); not marked `integration` because plan 05 §1 names only five, so `third-party` reports it. Candidate for `integration: ["uqr"]`. |
| `common/EmptyStateBlock` | core | Plan: core. Imports a type from `lucide-react`: reported as `third-party … (type)`. |
| `core/DateRangePicker` | core | Plan: core, no integration. Imports `react-date-range` directly (StaticRange and range types) and `react-spring`. Candidate for `integration: ["react-date-range"]`. |
| `core/DateRange` | primitives, integration | Plan lists it among primitives and as an integration. Not exported by `src/index.ts` (closure-check: "no entry", one of the three named M0 exceptions `M0_NO_ENTRY` in `tools/closure-check.mjs`). |
| `core/ActionBar` | core, infrastructure | Plan: infrastructure. It is a visible bar (Button, Icon, Text) with a Redux slice root; "composite" is arguable. |
| `core/AssetPreloader`, `core/SnackbarRoot` | core, infrastructure | Plan: infrastructure. SnackbarRoot imports `translation.service`. |
| `core/_showcase`, `core/MUIComponentsShowcase` | core, infrastructure | Plan: infrastructure. Not reached from any build entry. They should get no lean entry. |
| `core/AutocompleteWithAnchor`, `core/ListItem` | core | Not exported by `src/index.ts` (closure-check: "no entry", named M0 exceptions in `M0_NO_ENTRY`; any other folder without an entry fails the check, and the list is emptied in M1). AutocompleteWithAnchor is not reached at all. |
| `core/NotificationAction` | common | Not reached from any build entry. |
| `common/LiteralModalHeader` | common | Holds only a stylesheet; no module. |

## 5. Shared files: `pure` or `host`

97 production files in `src/helpers`, `src/custom-hooks`, `src/services`, `src/stores`, `src/vanguard-config` and
`<root>/config` (the gate needs `config/apiKeys.ts`, which `use-google-map-api-loader` imports): 77 `pure`, 20 `host`.

A file is `host` when it knows rankingCoach (translation, `window.store` / `rcWindow`, URL rewriting, rankingCoach
hosts, API keys), is one of the capabilities of plan 03 (markup, the asset map, device facts, the support widget), or
imports a `host` file (the gate rejects a `pure` file that reaches a `host` one).

Host by itself (11): `services/translation.service`, `services/device.service`, `services/support.service`,
`stores/window.store`, `stores/public-widgets-data.store`, `helpers/translation-helper`,
`helpers/update-image-url-with-base-request`, `helpers/is-in-embeded-env`, `helpers/sanitize-html` (markup
capability, plan 03 §3), `custom-hooks/use-dynamic-import/use-dynamic-import` (asset map, plan 03 §4),
`config/apiKeys`.

Host because they import a host file (9), which the reviewer should know:

| File | Imports |
|---|---|
| `helpers/validators/valid-input/valid-input.ts` | `translation.service` (root-domain error message) |
| `custom-hooks/useFormConfig.ts`, `custom-hooks/use-form-store.ts` | `valid-input` |
| `helpers/input-preventions/prevent-input.ts` | `useFormConfig` |
| `helpers/charts/translate-labels.ts` | `translation.service` |
| `custom-hooks/useImageUrl.ts`, `custom-hooks/useLazyImage.ts` | `public-widgets-data.store` |
| `custom-hooks/use-dynamic-import/use-selective-dynamic-import.ts` | `use-dynamic-import` |
| `custom-hooks/use-google-map-api-loader.ts` | `config/apiKeys` |

Consequence: the 17 files below `common` that import `useFormConfig` are `host` violations (4 of them import only types), and the engine's
`use-field-binding.ts` imports `valid-input`. Plan 03 §5 removes the phone part; the translated root-domain message in
`valid-input` also needs a capability, which plan 03 does not mention.

**Contradicts plan 05 §1 ("services and stores are host"):** `services/date.service.ts` (date arithmetic over
`legacy-date`) and `services/ambient-activity.service.ts` (DOM input tracker) know nothing about rankingCoach and are
`pure`. Both are imported only from `common` today, so the gate counts the same either way.

Judgement: `helpers/url-params.ts` reads `window.location.search` (any browser page): `pure`.
`helpers/redux-common.ts` is not classified because no production file reaches it (its five slice importers are the
unimported slices of plan 05 §2 repair 5).

Pure shared files that import tiered folders (rule `shared-up`, 12 entries): `use-stepper` (Modal parts, IconNames),
`use-get-text-differences` and `validate-input-types` (Text), `date-helpers` (DateRangePicker utils),
`download-helpers` (Documents types), `opening-hours` (common/OpeningTimes), `design-language-line-chart-options`
(common/DesignLanguageAccent), `knobs.generated` (types of Button, Textarea, PageSectionRecommended).

## 6. Found while classifying

- `src/core/AnimatedConditional/animated-contitional-animations.ts` imports `src/test-utils/timings.ts` (the test
  harness folder) in production code (rule `outside`).
- `src/core/DateRangePicker/DateRangePickerBase/DateRangePickerBase.tsx` imports
  `src/app-loaders/load-component/moment.config.ts` (rule `outside`).
- `src/core/SvgImage/SvgImage.tsx` calls `require(\`${path}\`)` (rule `unresolved`).
- Cycles (rule redefined 2026-12-15 after review finding 23: strongly connected components of the folder graph, not
  two-way pairs). Value imports form 4 components:
  `common/ComingSoonCard, common/StatisticsBoard`; `core/List, core/ListItem`; a modal and media loop of 10 folders
  (`common/InfoIcon`, `core/Accordion`, `Cropper`, `CustomModals`, `Documents`, `FileSelect`, `Gallery`, `Modal`,
  `RcErrorBoundry`, `StandardModals`); a form and input loop of 11 (`core/Button`, `CheckBox`, `Form`, `Input`, `Menu`,
  `MenuItem`, `Popover`, `Select`, `Table`, `_internal`, `primitives/react`). Type imports widen the last one by
  `core/VanguardStoreProvider` (a fifth entry, marked `(type)`). Every one of the former 15 pairs lies inside one of
  these; `common/InfoIcon` and `core/Accordion` (and in the form loop `Button`, `CheckBox`, `Input`, `Menu`,
  `MenuItem`, `Popover`) are in a loop only through three or more folders, which the pair rule did not see. 26 folders
  are in a cycle.
- Rule `outside` now covers every production importer (review finding 23), not only folders below `common`: the two
  build entries import modules outside the tiered and shared roots: `src/index.ts` → `src/styles.ts` and
  `src/examples/SelectiveImportExample.tsx` (an example file shipped through the root entry), `src/index-wordpress.ts`
  → `src/styles.ts` and the 9 wrappers of `src/wordpress/` (14 `outside` entries in all, 2 before).
