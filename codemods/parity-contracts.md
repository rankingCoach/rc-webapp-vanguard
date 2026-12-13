# Vanguard 5.0 parity contracts

Vanguard 5.0 ships the controlled-prop contracts below. Input and Select expose `onValueChange`, CheckBox exposes `onCheckedChange`, Menu exposes `onOpenChange`, and Pagination exposes `onPageChange`. The table in §4 lists the legacy props the codemod recognizes.

The table describes migration for the default Vanguard entry. `formconfig` remains supported on form components such as Input, and the package exports `useFormConfig`. Modal and Drawer keep their optional `onClose` callbacks with an optional `ModalResponse` argument.

Naming and event reference: ui-sdk (`vercel-labs/ui` at `12379238`).

## 1. Change details

1. The migrated callbacks take `(next, details)`. The details carry `reason`, optional `event` and `source`.
2. When present, `event` is the native DOM event. Check the adapter report if a legacy handler relies on React-specific event methods or properties.
3. Components report their own reason sets, with values such as `trigger-press`, `item-press`, `escape-key`, `outside-press` and `focus-out`. For example, the shared mapping converts `escapeKeyDown` to `escape-key` and `backdropClick` or `clickaway` to `outside-press`.
4. The shared source union is `mouse | touch | pen | keyboard | virtual | programmatic | agent`.
5. Cancelable details expose `cancel()` and `canceled`. For controlled state, the host decides whether to accept the next value. The internal `NonCancelableChangeDetails` type omits both cancellation members.
6. The implementation uses internal types such as `ValueChangeHandler`, `CheckedChangeHandler`, `PressedChangeHandler`, `OpenChangeHandler` and `PageChangeHandler` from `src/primitives/core/change-details.ts`. For consumer code, derive the callback signature from the component’s public prop type.

## 2. State prop examples

These are examples from the shipped components. Optional initial-state props vary by component.

| State | Example | Props |
|---|---|---|
| Value | RadioButtonGroup | `value`, `defaultValue`, `onValueChange` |
| Checked | CheckBox | `checked`, `defaultChecked`, `onCheckedChange` |
| Pressed | ToggleButton | `pressed`, `onPressedChange` |
| Open | `Menu.Root` | `open`, `defaultOpen`, `onOpenChange` |
| Page | Pagination | `page`, `defaultPage`, `onPageChange` |
| Expanded | TreeView | `expanded`, `defaultExpanded`, `onExpandedChange` |

## 3. Component imports, compound parts and DOM slots

- Import `Select`, `Menu` and `Tabs` by component name from their matching public subpaths. `Select` and `Tabs` expose their monolithic components there. Their rendered slots do not imply named part exports.
- `Menu` also exposes `Menu.Root`, `Menu.Trigger`, `Menu.Popup` and `Menu.Item`. Import the standalone `MenuItem` from `@rankingcoach/vanguard/MenuItem`. `Menu.Root` provides context without rendering a DOM element. The trigger uses `data-slot="menu-trigger"`; the popup uses `data-slot="menu-popup"`.
- Other compound examples include `Tooltip.Root`, `Tooltip.Trigger`, `Tooltip.Popup`, `Tooltip.Arrow`, `Autocomplete.Listbox`, `Modal.Header` and `ToggleButtonGroup.Item`. Import the owning component from its public subpath. `Tooltip` is the parts object. `ModalHeader` is also available as a named export from the Modal subpath.
- Use actual DOM slots when writing selectors. For example, the Select trigger uses `data-slot="select-trigger"`. A part’s props determine rendering overrides. `Menu.Trigger` accepts a `render` element or callback and React-node children.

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

Component-specific fields in the shipped callback details:

1. Select requires `details.option` for the chosen option. TimePicker makes `details.option` optional. Check it before reading its fields.
2. Slider `details.activeThumb` is the index of the thumb moved by an interaction. Imperative notifications have no thumb. The value is a number, a range, or `undefined` for an unset form value.
3. DateRangePicker `details.origin` (`'MANUAL' | 'AUTOMATIC'`; `details.source` is taken by the shared contract).
4. RichTextEditor `details.plainText`.
5. DateTimePicker has optional `details.date` (Unix seconds at local midnight) and `details.time` (`HH:mm`). The legacy adapter maps a null combined date to `undefined`.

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
