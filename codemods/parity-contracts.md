# Vanguard 5.0 parity contracts (wave 0)

Status: contract only. No component uses it yet; wave 1 changes components to match.

Owner decisions this file follows (`vanguard-verify/v5/DECISIONS.md` D8, 2026-12-11):

1. Old prop names are **removed** in 5.0 (no deprecated aliases). The codemods in this folder ship with the package and do the move.
2. `formconfig` stays as an adapter.
3. The monolith components stay; parts are added beside them.
4. Modal and Drawer keep `onClose(ModalResponse)`.
5. Migration is described as 4.0 → 5.0.

Reference: ui-sdk `vercel-labs/ui` @ `12379238` (Apache-2.0). The read-only clone is at `vanguard-verify/v5/ref/ui-sdk`.

## 1. Change details

Types are in `src/primitives/core/change-details.ts`. They have the same shape as ui-sdk's `packages/core/src/foundation/kernel/details.ts`.

1. Every `on<Key>Change` callback is `(next, details)`:
   1. `next` comes first.
   2. `details` is `{ reason, event?, source, cancel(), canceled }`.
2. `event` is the **native DOM event**, as in ui-sdk. 4.x callbacks received React synthetic events. A handler that only reads `event.target.value` / `.checked` loses nothing, because the codemod passes the value directly. A handler that reads anything else from the event is flagged.
3. `reason` uses ui-sdk's vocabulary (`trigger-press`, `item-press`, `escape-key`, `outside-press`, `focus-out`, …). The MUI-era strings map through `LEGACY_REASON_TO_CHANGE_REASON`; for example `escapeKeyDown` → `escape-key` and `backdropClick` / `clickaway` → `outside-press`.
4. `source` is one of `mouse | touch | pen | keyboard | virtual | programmatic | agent`.
5. `cancel()` stops an uncontrolled change. A controlled component ignores it.
6. Handler types:
   1. `ValueChangeHandler`.
   2. `CheckedChangeHandler`.
   3. `PressedChangeHandler`.
   4. `OpenChangeHandler`.
   5. `PageChangeHandler`. ui-sdk Pagination keeps `page` / `defaultPage` / `onPageChange`, not `value`.

## 2. State prop families (ui-sdk names, read from source)

| Family | Props | ui-sdk components using it |
|---|---|---|
| value | `value`, `defaultValue`, `onValueChange(value, details)` | input, textarea, select, combobox, autocomplete, radio (group), slider, tabs, toggle (group), segmented-control, rating, calendar, date-picker, date-input, time-input, color-picker, file-input, listbox, accordion, tree, checkbox (group) |
| checked | `checked`, `defaultChecked`, `onCheckedChange(checked, details)` | checkbox, switch, menu checkbox item, tree item checkbox |
| pressed | `pressed`, `defaultPressed`, `onPressedChange(pressed, details)` | toggle |
| open | `open`, `defaultOpen`, `onOpenChange(open, details)` | dialog, drawer, popover, tooltip, hover-card, collapsible, menu, select, date-picker, accordion (item) |
| page | `page`, `defaultPage`, `onPageChange(page, details)` | pagination, carousel |
| expanded | `expanded`, `defaultExpanded`, `onExpandedChange(expanded, details)` | tree, waterfall |

## 3. Part naming convention

1. **Flat named exports from the component's subpath, with ui-sdk part names:** `Select`, `SelectTrigger`, `SelectContent`, `SelectItem`; `Menu`, `MenuTrigger`, `MenuContent`, `MenuItem`; `Tabs`, `TabsList`, `TabsTab`, `TabsPanel`. ui-sdk's popup part is `Content`, not `Popup`.
2. **The 4.1 statics stay as aliases of the flat exports:** `Menu.Root`, `Menu.Popup`, `Tooltip.Root`, `Autocomplete.Listbox`, `Modal.Header`, `ToggleButtonGroup.Item`. 4.1 was never released, so renaming `Popup` → `Content` costs nothing now.
3. **The bare component name stays the monolith (D8.3).** The part tree's root is `<Component>Root`, for example `SelectRoot`. ui-sdk uses the bare name for the root; Vanguard cannot, because the bare name is the monolith.
4. **Every part sets `data-slot="<component>-<part>"`.** It is kebab-case and matches the existing 4.1 slots (`menu-popup`, `select-trigger`). The root gets the bare `<component>`.
5. **Every element part takes `render` and `children(state)`**, through `primitives/react/render-element.ts`.

## 4. Controlled-prop renames (codemod `controlled-props`)

Generated from `codemods/controlled-props/rules.mjs`. `_controlled-props.spec.ts` fails if this table and the rules differ.

The last column shows how each OLD callback argument is rebuilt from the new `(next, details)`:

1. `event` = `details.event`, which is native in 5.0.
2. `details.x` = a field of the 5.0 details.
3. `{ value: next }` = 4.x passed an object.
4. `— (removed)` = there is no 5.0 equivalent; a handler that uses it is left for a person.

<!-- rules-table:start -->
| Component | Prop renames | Old callback → new callback | Old arguments, from `(next, details)` |
|---|---|---|---|
| Input | – | `onChange` → `onValueChange` | event |
| Textarea | – | `onChange` → `onValueChange` | event |
| Select | – | `onChange` → `onValueChange` | event, details.option |
| TimePicker | – | `onChange` → `onValueChange` | event, details.option |
| Autocomplete | – | `onChange` → `onValueChange` | event, next, — (removed), — (removed) |
| Switch | `value` → `checked` | `onChange` → `onCheckedChange` | event |
| CheckBox | – | `onChange` → `onCheckedChange` | event |
| AvatarCheckbox | – | `onChange` → `onCheckedChange` | next |
| Slider | – | `onChange` → `onValueChange` | event, next, details.activeThumb |
| ToggleButtonGroup | – | `onChange` → `onValueChange` | event, next |
| ToggleButton | `selected` → `pressed` | `onChange`: manual | old (event, value) has no ui-sdk Toggle equivalent; use the group or onPressedChange |
| Tabs | – | `onChange` → `onValueChange` | event, next |
| Tabs | – | `onValueChange` → `onValueChange` | next, event |
| Pagination | – | `onChange` → `onPageChange` | event, next |
| StarRating | – | `onChange` → `onValueChange` | { value: next } |
| DatePicker | – | `onChange` → `onValueChange` | next |
| DateRangePicker | – | `onChange` → `onValueChange` | next, details.origin |
| DateTimePicker | – | `onChange`: manual | 5.0 value shape (date, time, dateTime) not decided |
| RichTextEditor | – | `onChange` → `onValueChange` | next, details.plainText |
| TogglerWithText | – | `onChange` → `onValueChange` | next |
| TreeView | `selected` → `value`, `defaultSelected` → `defaultValue` | `onNodeSelect` → `onValueChange` | event, next |
| TreeView | `selected` → `value`, `defaultSelected` → `defaultValue` | `onNodeToggle` → `onExpandedChange` | event, next |
| Collapse | `isOpen` → `open` | – | – |
| DropdownMenu | `isOpen` → `open` | `toggleIsOpen` → `onOpenChange` (on close only) | () |
| PopoverModal | `isOpen` → `open` | `onClose` → `onOpenChange` (on close only) | () |
| Menu | – | `onClose` → `onOpenChange` (on close only) | event, details.reason |
| Snackbar | – | `onClose` → `onOpenChange` (on close only) | event, details.reason |
| Modal | – | `onClose`: unchanged (D8) | – |
| Drawer | – | `onClose`: unchanged (D8) | – |
<!-- rules-table:end -->

Component-specific details fields this table introduces (wave 1 adds them to each component's details type):

1. Select / TimePicker `details.option` (the chosen option object).
2. Slider `details.activeThumb` is the index of the thumb moved by an interaction. Imperative notifications have no thumb. The value is a number, a range, or `undefined` for an unset form value.
3. DateRangePicker `details.origin` (`'MANUAL' | 'AUTOMATIC'`; `details.source` is taken by the shared contract).
4. RichTextEditor `details.plainText`.

## 5. Handler adapter shape

A potentially nullish value on a renamed controlled boolean prop is coalesced to `false`. This preserves the 4.x off state when data is missing.

1. **Inline arrow function:** rewritten in place.
   1. `e.target.value` / `e.target.checked` (including `currentTarget`) → the new first parameter.
   2. Other old arguments become destructured details: `(e, opt) => pick(opt)` → `(_value, { option: opt }) => pick(opt)`.
   3. Open family: the body runs only on close: `() => close()` → `(open) => { if (!open) { close(); } }`.
2. **Any other expression** (a reference, a member, a call): wrapped. `onChange={h}` → `onValueChange={(value, details) => h?.(details.event, value)}`.
   1. The call is optional (`h?.(…)`) because `h` may be an optional prop that 4.x skipped when undefined. The TypeScript checker resolves the binding in the current file. If that binding is reassigned in the file, the adapter captures the callback when the JSX is evaluated. Close adapters also capture non-identifier expressions such as a factory call or a getter at that point. A local function or a `const` initialized with a function uses a plain call; other adapters retain the optional call.
   2. When the old callback took only the value, the prop is just renamed: `onChange={setDate}` → `onValueChange={setDate}`.
   3. When the TypeScript checker resolves the callback signature, the adapter passes only its declared positional arguments. Rest-parameter handlers receive all mapped arguments.
   4. Scalar Slider adapters guard against a non-numeric notification when the value or old callback is known to be scalar.
   5. For a known required event argument, the adapter calls the handler only when a native event is available. If the callback accepts `null` but excludes `undefined`, an absent event becomes `null`. Typed event adapters keep the native-event review flag when the legacy annotation requires an assertion.
   6. An open-family no-op (`() => undefined`, `() => {}`) is just renamed.
3. **Left for a person and listed:**
   1. Elements with `{...spread}` props.
   2. Handlers that use an argument with no 5.0 equivalent (Autocomplete `reason` / MUI details).
   3. Both the old and the new prop set.
   4. ToggleButton `onChange`.
   5. DateTimePicker `onChange` (its value shape is not decided).
   6. Legacy handlers that inspect `arguments` when their declared arity would otherwise cause the adapter to trim arguments.
   7. Tabs `onValueChange` callbacks whose second argument cannot be verified or that destructure the legacy event. The migration checks how the callback uses the argument, regardless of its parameter name.
4. **Changed but flagged:**
   1. `native-event`: the handler reads the event beyond `target.value` / `target.checked`.
   2. `reason-vocabulary`: the handler reads the close reason, which is now a ui-sdk reason string.

## 6. Running the codemods

```sh
node codemods/cli.mjs subpath-imports     <dir> [--write] [--to @rankingcoach/vanguard] [--package vanguard]
node codemods/cli.mjs controlled-props    <dir> [--write] [--only Select]
node codemods/cli.mjs mui-class-selectors <dir> [--write]
```

1. Without `--write` the codemods read only and print:
   1. Counts per rule.
   2. Every skipped site ("left untouched").
   3. Every flagged site ("changed, needs a look").
2. `--json <file>` writes the same report as JSON.
3. `subpath-imports` emits `@rankingcoach/vanguard/<Dir>` by default. A TS `paths` alias like rc-webapp's `"vanguard/*": ["./node_modules/@rankingcoach/vanguard/*"]` maps to files and does not read package.json `exports`, so `vanguard/Select` would not type-check through it.
4. A file whose output would have more syntax errors than its input is never written; it is listed as `output-does-not-parse`.

## 7. Shipping the codemods with the package (D8.4; owner of the wiring: G3)

The code is ready for this plan. `package.json` is not changed yet.

1. `package.json` `files`: add `"codemods"` and `"!codemods/**/_*.spec.ts"`. The specs stay out; `cli.mjs`, `lib/`, the three codemod folders, `parity-contracts.md` and the generated `export-map.json` ship.
2. `package.json` `bin`: add `"vanguard-codemod": "./codemods/cli.mjs"` next to the existing `"vanguard"` entry. A consumer runs `npx vanguard-codemod controlled-props src`.
3. Build step: append `node codemods/cli.mjs export-map . --out codemods/export-map.json` to `build-lib`, after `node scripts/build-subpaths.mjs`. It writes the name → subpath map that `subpath-imports` otherwise computes from `src/index.ts` and the barrels, which are not shipped. The file is a build output: add `codemods/export-map.json` to `.gitignore`.
4. `subpath-imports` reads the map from `src/` when `src/index.ts` exists (this repo), otherwise from `codemods/export-map.json` (a consumer install). It still imports `scripts/build-subpaths.mjs`, which ships because `scripts` is already in `files`.
5. TypeScript: the codemods need the compiler's JS API, which typescript@7 (tsgo) does not have. The CLI takes the first of:
   1. `typescript5` (this repo's devDependency alias).
   2. The consumer's own `typescript`, resolved from the working directory.
   3. A `typescript` next to the package.
6. If none has the API, the CLI stops with: run `npx -p typescript@5 -p @rankingcoach/vanguard vanguard-codemod …`, or add `typescript@5` as a devDependency. Optionally declare `"typescript": ">=4.7 <7"` as an optional peer dependency (`peerDependenciesMeta.typescript.optional: true`), so package managers warn about an incompatible version instead of installing one.
7. Check after wiring: `npm pack`, install the tarball into an empty project with `typescript@5`, run `npx vanguard-codemod subpath-imports <dir>`. The same flow was simulated without packing (package copied without `src/`, no `typescript5`, consumer `typescript` 5.9): 1 file, 2 specifiers moved.
