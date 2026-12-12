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
| RadioButtonGroup | – | `setRadioValueFn` → `onValueChange` | next |
| StarRating | – | `onChange` → `onValueChange` | { value: next } |
| DatePicker | – | `onChange` → `onValueChange` | next |
| DateRangePicker | – | `onChange` → `onValueChange` | next, details.origin |
| DateTimePicker | – | `onChange` → `onValueChange` | details.date, details.time, next ?? void 0 |
| RichTextEditor | – | `onChange` → `onValueChange` | next, details.plainText |
| TogglerWithText | – | `onChange` → `onValueChange` | next |
| TreeView | `selected` → `value`, `defaultSelected` → `defaultValue` | `onNodeSelect` → `onValueChange` | event, next |
| TreeView | `selected` → `value`, `defaultSelected` → `defaultValue` | `onNodeToggle` → `onExpandedChange` | event, next |
| Collapse | `isOpen` → `open` | – | – |
| DropdownMenu | `isOpen` → `open` | `toggleIsOpen` → `onOpenChange` (on close only) | () |
| PopoverModal | `isOpen` → `open` | `onClose` → `onOpenChange` (on close only) | () |
| Menu | – | `onClose` → `onOpenChange` (on close only) | event, details.reason |
| Snackbar | – | `onClose` → `onOpenChange` (on close only) | event, details.reason |
| AppBar | – | `component`: removed when literal, else manual | remove the ignored root override and preserve any expression side effects |
| Toolbar | – | `component`: removed when literal, else manual | remove the ignored root override and preserve any expression side effects |
| MenuItem | – | `component`: removed when literal, else manual | remove the ignored root override and preserve any expression side effects |
| Modal | – | `onClose`: unchanged (D8) | – |
| Drawer | – | `onClose`: unchanged (D8) | – |
<!-- rules-table:end -->

Component-specific details fields this table introduces (wave 1 adds them to each component's details type):

1. Select / TimePicker `details.option` (the chosen option object).
2. Slider `details.activeThumb` is the index of the thumb moved by an interaction. Imperative notifications have no thumb. The value is a number, a range, or `undefined` for an unset form value.
3. DateRangePicker `details.origin` (`'MANUAL' | 'AUTOMATIC'`; `details.source` is taken by the shared contract).
4. RichTextEditor `details.plainText`.
5. DateTimePicker `details.date` (Unix seconds at local midnight) and `details.time` (`HH:mm`). The legacy adapter passes `undefined` if the combined date is absent.

## 5. Handler adapter shape

A potentially nullish value on a renamed controlled boolean prop is coalesced to `false`. This preserves the 4.x off state when data is missing.

RadioButtonGroup uses `undefined` or an omitted `value` for uncontrolled selection. An explicit `null` selects a null-valued option if one exists. When migrating `setRadioValueFn`, the codemod preserves explicit `null` and coalesces a possibly undefined `value` only when it can verify that the options exclude `null`. It leaves an ambiguous element for manual review.

1. **Inline arrow function:** rewritten in place.
   1. `e.target.value` / `e.target.checked` (including `currentTarget`) → the new first parameter. A destructured `target` or `currentTarget` on a checked control is supported when every use directly reads `checked` in the same invocation.
   2. Other old arguments become destructured details: `(e, opt) => pick(opt)` → `(_value, { option: opt }) => pick(opt)`.
   3. Autocomplete: strict comparisons of the third parameter to the literal `selectOption` compare `details.reason` to `item-press`. The rule requires every reference to that parameter to fit this pattern.
   4. Open family: the body runs only on close: `() => close()` → `(open) => { if (!open) { close(); } }`.
2. **Any other expression** (a reference, a member, a call): wrapped. `onChange={h}` → `onValueChange={(value, details) => h?.(details.event, value)}`.
   1. The call is optional (`h?.(…)`) because `h` may be an optional prop that 4.x skipped when undefined. The TypeScript checker resolves the binding in the current file. If that binding is reassigned in the file, the adapter captures the callback when the JSX is evaluated. Close adapters also capture non-identifier expressions such as a factory call or a getter at that point. A local function or a `const` initialized with a function uses a plain call; other adapters retain the optional call.
   2. When the old callback took only the value, the prop is just renamed: `onChange={setDate}` → `onValueChange={setDate}`.
   3. When the TypeScript checker resolves the callback signature, the adapter passes only its declared positional arguments. Rest-parameter handlers receive all mapped arguments. The CLI uses the nearest `tsconfig.json` to resolve additional zero-argument signatures, including imported and inferred members. A member identified this way is captured during JSX evaluation.
   4. Scalar Slider adapters guard against a non-numeric notification when the value or old callback is known to be scalar.
   5. For a known required event argument, the adapter calls the handler only when a native event is available. If the callback accepts `null` but excludes `undefined`, an absent event becomes `null`. Typed event adapters keep the native-event review flag when the legacy annotation requires an assertion.
   6. An open-family no-op (`() => undefined`, `() => {}`) is just renamed.
   7. A named handler can also be rewritten at its declaration when the TypeScript project can verify that the binding is a private local `const` arrow and every use belongs to the same Vanguard callback. For Tabs or ToggleButtonGroup, the rule drops an unused first event parameter. For Select it keeps the option argument and passes `details.option`. For Input it replaces one direct `target.value` or `currentTarget.value` read at handler entry with the string argument. Calls, exports, forwarded props and potentially later reads leave the declaration for review.
3. **Left for a person and listed:**
   1. Elements with `{...spread}` props.
   2. Handlers that use an argument with no 5.0 equivalent, including general Autocomplete reason use and the old MUI details argument.
   3. Both the old and the new prop set.
   4. ToggleButton `onChange`.
   5. Legacy handlers that inspect `arguments` when their declared arity would otherwise cause the adapter to trim arguments.
   6. Tabs `onValueChange` callbacks whose second argument cannot be verified or that destructure the legacy event. The migration checks how the callback uses the argument, regardless of its parameter name.
   7. Inline callback rewrites with parameter defaults, including defaults inside destructuring. A default may use an old argument or have an observable side effect.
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

## 7. Shipping the codemods with the package (D8.4)

1. The package ships the CLI, the codemod modules and the generated `export-map.json`. Consumers run `npx vanguard-codemod controlled-props src`.
2. `build-lib` generates `codemods/export-map.json` after the subpath build. The codemod reads the map from source in this repo or from the generated JSON in an installed package.
3. The CLI uses the package's `typescript5` dependency, an alias of TypeScript 5.9.3 with the JavaScript compiler API. A consumer can keep TypeScript 7 or its existing compiler.
