# 06. Open contract, extension and server components

Milestone M4. Read [`README.md`](README.md) §5 and §10 and plan 05 §1 first.

**Goal:** a library or project can place, wrap, restyle and extend a Vanguard component without forking it, and a
Next.js App Router app can import one. Scope is the **pilot set**; the rest of the tiers follow the same pattern
afterwards.

**Pilot set** (what the Dineful page, the parity board and `ddd-clouddrive` need): Button, IconButton, Link, Input,
Textarea, Select, CheckBox, Switch, RadioButtonGroup, Tooltip, Popover, Menu, DropdownMenu, Tabs, ToggleButtonGroup,
Alert, StatusBadge, Chip, Skeleton, Divider, Modal, Drawer, Snackbar with SnackbarRoot, DataTable, SurfaceCard.

## Current state (verified 2026-12-14)

- Of 204 exported components, 93 accept `className`, 28 `style`, 14 `ref`, 8 `innerRef`, 17 the full set of HTML
  attributes. Components differ in where things land:
  - `Button`: `className` is deprecated (`src/core/Button/Button.tsx:89-90`) and lands on the inner `<button>`
    (line 535); the outer `<span>` (514-517) has no `data-slot`.
  - `Link`: remaining props go to the inner `Text` (`src/core/Link/Link.tsx:43-68`), not to the `<a>`.
  - `Input`: the legacy `onChange` is suppressed in favour of `onValueChange` (`src/core/Input/Input.tsx:36`);
    the native input is reached through `inputRef`.
  - `Menu` already takes `slotProps` with its own names, `root`, `paper`, `list` (`src/core/Menu/Menu.tsx:102`),
    which are not its `data-slot` names. `Tabs` and `Select` render repeated children, so one slot name means many
    elements.
- A `render` prop exists in the engine (`src/primitives/react/render-element.ts:3-10`, merge rules 34-40) and is used
  by `Menu.Trigger` and `Tooltip.Trigger`. Its rules are decided: the consumer's handler runs first and
  `preventDefault` stops Vanguard's (`agentic-plans/ui-sdk-architecture-investigation.md` §41.5). `mergePartProps`
  lets a consumer's ARIA attribute win today. There is no `asChild`, by design.
- Parts exist for Menu, Tooltip, Modal (aliases), Autocomplete, ToggleButtonGroup, DataTable, ActionCard, Table.
- `data-slot` is on 177 of 291 core files and pinned by 142 specs (decision D2). `data-variant` is emitted in 8
  folders and `data-size` in 10. `Button` emits neither (`Button.tsx:526-528`).
- Variants are closed enums; an unknown `Button` type renders as primary (`Button.tsx:432-433`).
- Default props per project are typed for 7 props on 3 components
  (`src/vanguard-config/knobs.generated.ts:1698-1702`); the run time accepts any component. 13 behaviour knobs exist
  and are selected per preset.
- Forms use Vanguard's own store (`useFormStore`, the `field` prop). `ddd-admin-ui`, `ddd-clouddrive` and Dineful use
  react-hook-form.
- `Modal` is a `div role="dialog"` with no focus trap; service-opened modals ignore Escape; `Drawer` does not hold
  focus; closing `DropdownMenu` with Escape drops focus to the page (`agentic-plans/KNOWN-ISSUES.md`). A focus trap
  and a modal host exist in the engine (`src/primitives/react/FocusTrap`, `Modal/ModalHost`).
- `dist` has no `"use client"`. Forwarders for `core` use named re-exports; forwarders for `./common/*` use
  `export *` (`scripts/build-subpaths.mjs:44,72`). Dineful is Next.js 16 with Turbopack.

## 1. The contract, per component

There is no single rule that fits `Button`, `Link`, `Input`, `Menu` and `Tabs` as they are written. So the contract
is a small set of rules **plus a declared table per component**, and a spec that checks each component against its
own table.

Rules that hold everywhere and change no existing meaning:

| # | Rule |
|---|---|
| C1 | `ref` reaches the native interactive element (the `<button>`, the `<input>`), or the outermost element when there is none. The table names the element. |
| C2 | Unknown DOM props (`id`, `tabIndex`, `aria-*`, `data-*`, event handlers) land on the element the table names, normally the same as `ref`. |
| C3 | Each component declares its slots in a typed `slotProps`. Names are the component's own (existing names such as Menu's `root`, `paper`, `list` stay; each maps to a documented `data-slot`). A slot that repeats (a tab, an option) takes a function of the item. An outer wrapper with no slot today gets a name and a `data-slot`. |
| C4 | Merging follows §41.5: class names joined, styles merged, the consumer's handler first, `preventDefault` stops Vanguard's. ARIA attributes and `role` that the component computes are listed as protected per component and win over the caller's. |
| C5 | Every primitive emits `data-slot`, `data-variant` and `data-size` where it has them, and its state attributes. |
| C6 | `render` replaces the rendered element on Button, Link, MenuItem, Tab and every trigger part. |
| C7 | Form controls: the table says what `ref`, `name`, `value` or `checked`, `onChange` and `onBlur` mean for that control. The target is that `{...field}` from react-hook-form works on Input, Textarea, Select, CheckBox, Switch and RadioButtonGroup while `onValueChange(value, details)` and today's `onChange` handling keep their meaning. Where the two cannot both hold on one prop (Input's suppressed `onChange`), the control gets a documented adapter (`field={rhfField(field)}`), not a changed prop. |

`src/core/_root-contract.spec.tsx`: one parametrised spec. Each component in the tiers has a small contract file
beside it (root element, ref target, slots, protected attributes, form semantics). The spec renders the component
with `ref`, DOM props and `slotProps` for every declared slot and asserts the table; for form controls it mounts a
react-hook-form form and checks typing, submit, validation error and reset. Components without a contract file are
the baseline, which only shrinks. The pilot set must be complete for M4.

## 2. Extension levels

| Level | Work |
|---|---|
| 3. Project SCSS on stable hooks | C5, plus the layered stylesheet of plan 05. Documented selector form: `[data-slot="button"][data-variant="primary"]`. |
| 4. Default props per project | The generator emits `VanguardComponentDefaults` for every component in the tiers (props whose type is a union, boolean or number). Each pilot component calls `useComponentDefaults`. |
| 5. Wrapping | C1 to C4. |
| 6. A new variant without a fork | A project declares extra variant names in its Vanguard config (`components.Button.variants: ['brand']`) and, for types, merges them into an empty interface (`ButtonVariantOverrides`). A declared name renders the base rules with `data-variant="brand"`; the project supplies the CSS. A name that is **not** declared keeps today's fallback to primary, so nothing changes for existing callers. Applies to Button, Chip, Alert, StatusBadge. |
| 7. Replacing a part | C6. Replacing a whole component is not offered. |

Each level gets one story and one page in the consumer docs (plan 07) that shows the supported way.

## 3. Overlays

1. `Modal` and `Drawer` use the engine's focus trap: focus moves in, stays in, returns to the trigger; Escape closes.
   The behaviour is a behaviour knob (`modal.focusTrap`, `drawer.focusTrap`), **on** in the `default` preset and
   **off** in `classic` and `designLanguage`, so rc-webapp does not change until it chooses to.
2. Declarative use: `Modal.Root` and `Drawer` accept `open` and `onOpenChange`; `ModalService` stays.
3. Known issues fixed under the same knobs: service-opened modals and Escape, focus after closing `DropdownMenu`.
4. Per overlay: a keyboard spec (open, Tab cycle, Escape, focus return), including a menu inside a dialog and a
   select inside a drawer, both portalled; an axe check in the story; the checks of README §10.

## 4. Icons, phase 2

Primitives import the glyphs they draw as components (`<ChevronDownGlyph />`), generated from the same SVG sources.
`Icon` keeps name lookup for sets a host registers. After this a lean consumer has no asset chunk. The generated
system-icon loader of plan 03 §4 is removed.

## 5. Server components and Next.js

What can be promised, and what cannot:

- A named forwarder whose first statement is `'use client'` is a client boundary: a server component can render
  `<Button>` from it with serialisable props.
- A server component **cannot** read a property of a client reference, so compound parts (`Modal.Root`,
  `Tooltip.Trigger`), and anything that takes a function, a ref or an event handler, need a client file in the
  application. The docs say so and show the pattern.
- Client components still render on the server for the first paint, so import-time `window` access breaks them
  there. `src/_ssr.spec.ts` guards that for root exports; it gains the `./common/*` subpaths.
  Corrected on 2026-12-19 (measured, `8d8c70ce`): no built subpath reads the DOM at import time; all 338 forwarders
  import in Node without a DOM. What fails on a server is render-time access in three `common/` entries
  (`Portal`, `FileDrop`'s `FileDropOverlay`, `CommentItem`). The guard for the subpaths is `scripts/ssr-probe.mjs`
  with `scripts/_ssr-probe.spec.ts`, over `dist`; `src/_ssr.spec.ts` stays on the root barrels. The three repairs
  are in `src/` and are not made in the fast track (they change rankingCoach's built bytes).

Work:

1. `scripts/build-subpaths.mjs` writes `'use client';` as the first line of every forwarder that exports a component
   or a hook, compatible and lean. Forwarders that use `export *` are rewritten to named exports first. `./helpers`,
   `./config`, the theme entries, type-only subpaths and every forwarder whose declarations export no component or
   hook (today `./OverlayStacking`: a service and a constant) get none. **Done 2026-12-19 (`7f62cf77`):** 335 of the
   338 forwarders are boundaries; "component or hook" is read from the shipped declarations. Two consequences for the
   docs: a compound export (`Tooltip` with `Root`, `Trigger`, `Popup`, `Arrow`) is a boundary whose parts a server
   component cannot read, and the values a boundary exports beside its component (`ButtonSizes`, `TextTypes`,
   `IconNames`) are client references there, so server code cannot read `ButtonSizes.small`.
2. `scripts/_use-client.spec.ts`: every component forwarder starts with the directive; no helper forwarder does.
3. The root barrel mixes helpers and components. It gets no directive; the docs tell server code to import helpers
   from `./helpers` and components from their subpaths.
4. The Next.js part of the entry fixture (plan 03 §2, running from M1) is extended: a server page renders Button,
   Input and Tabs through lean and compatible named paths and through a `./common/*` path; a client page opens a
   Modal and a Select and uses compound parts. Production build, then a Playwright run with no hydration warning and
   no console error.

## 6. Acceptance for M4

- Contract files and spec complete for the pilot set; a story shows a react-hook-form form built from pilot
  components, with submit and reset.
- Overlay keyboard specs green with the knobs on; README §10 checked for the pilot set.
- Entry fixture green, Next.js part included.
- Budgets of 02 hold; lean lazy chunks are 0.
- rc-webapp loop green with the overlay knobs off.

## Decisions

- ⚑ Typed, component-owned slots with a declared mapping to `data-slot`. No `asChild`; `render` covers element
  replacement with the semantics already decided in §41.5.
- ⚑ No existing prop changes meaning in 5.x. Removing Button's wrapper, moving its `className`, or changing what
  Input's `onChange` does are 6.0 questions.
- ⚑ Unknown variant names keep the primary fallback unless the project declared them.
- ⚑ Overlay behaviour changes arrive through behaviour knobs, default on only in the `default` preset.

## Risks

- **A slot lets a caller break a component.** Protected attributes are declared per component and tested.
- **A bundler hoists a forwarder and loses the directive.** The entry fixture builds with Turbopack and checks the
  boundary.
- **Per-component tables grow slowly.** The pilot set is 25 components; the baseline shows the rest.

## Execution

```
lane:        vanguard-core
needs:       M3 (layered sheet, boundary gate); plan 03 phase 1 for icons
effort:      L (contract tables and spec over the pilot set), M (overlays), S (use client)
model:       Opus- or Fable-class implementer; Codex review of the contract spec and of any change to mergePartProps
risk:        medium
verify:      pnpm exec vitest run --project spec src/primitives/react
needs-human: a keyboard and screen-reader pass over Modal, Drawer, Select and Menu with a real screen reader
```
