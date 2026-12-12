/**
 * 4.0 → 5.0 controlled-prop renames: the single source for the `controlled-props` codemod and for the table in
 * codemods/parity-contracts.md (a spec keeps the two equal). Owner decision D8: the old names are REMOVED in
 * 5.0 (no deprecated aliases); Modal and Drawer keep `onClose(ModalResponse)`.
 *
 * New names are ui-sdk's (vercel-labs/ui @ 12379238, packages/core/src/components/<name>): value /
 * defaultValue / onValueChange, checked / onCheckedChange, pressed / onPressedChange, open / onOpenChange,
 * page / onPageChange, expanded / onExpandedChange. Every new callback is `(next, details)`, where details is
 * src/primitives/core/change-details.ts (`event` is the native DOM event).
 *
 * `args` describes the OLD callback's positional arguments in terms of the new `(next, details)` pair:
 *   'event'          the old React event → `details.event` (native now; flagged when the handler reads more
 *                    than `event.target[target]`)
 *   'next'           the new first argument (value / checked / open state's subject)
 *   'next ?? void 0' the new value with null converted to the legacy undefined
 *   'details.<key>'  a field of the new details
 *   'wrap:<key>'     the old argument was an object `{ <key>: next }`
 *   null             no 5.0 equivalent: a handler that uses it is left for a person
 * `target`: the property of the old event's target that equals the new first argument (`value`, `checked`).
 * `open: true`: an open-family close callback; the new handler runs only when `open` turns false.
 * `keepValueControlled`: coalesce an undefined legacy value to `null` only when options exclude `null`.
 * `inlineSelectOptionReason`: map strict literal comparisons of the legacy third argument in an inline arrow only.
 * `removeLiteral` (with `manual`): the prop is gone; a literal value on an element without a spread is deleted, any
 *                  other value is left for a person (`manual`), as removing it could drop a side effect or a binding.
 */
export const RULES = [
  // value family
  {
    component: 'Input',
    props: {},
    handlers: [{ from: 'onChange', to: 'onValueChange', args: ['event'], target: 'value' }],
  },
  {
    component: 'Textarea',
    props: {},
    handlers: [{ from: 'onChange', to: 'onValueChange', args: ['event'], target: 'value' }],
  },
  {
    component: 'Select',
    props: {},
    handlers: [{ from: 'onChange', to: 'onValueChange', args: ['event', 'details.option'], target: 'value' }],
  },
  {
    component: 'TimePicker',
    props: {},
    handlers: [{ from: 'onChange', to: 'onValueChange', args: ['event', 'details.option'], target: 'value' }],
  },
  {
    component: 'Autocomplete',
    props: {},
    handlers: [{ from: 'onChange', to: 'onValueChange', args: ['event', 'next', null, null], inlineSelectOptionReason: 'item-press' }],
  },
  {
    component: 'Switch',
    props: { value: 'checked' },
    handlers: [{ from: 'onChange', to: 'onCheckedChange', args: ['event'], target: 'checked' }],
  },
  {
    component: 'CheckBox',
    props: {},
    handlers: [{ from: 'onChange', to: 'onCheckedChange', args: ['event'], target: 'checked' }],
  },
  { component: 'AvatarCheckbox', props: {}, handlers: [{ from: 'onChange', to: 'onCheckedChange', args: ['next'] }] },
  {
    component: 'Slider',
    props: {},
    handlers: [{ from: 'onChange', to: 'onValueChange', args: ['event', 'next', 'details.activeThumb'] }],
  },
  {
    component: 'ToggleButtonGroup',
    props: {},
    handlers: [{ from: 'onChange', to: 'onValueChange', args: ['event', 'next'] }],
  },
  {
    component: 'ToggleButton',
    props: { selected: 'pressed' },
    handlers: [
      {
        from: 'onChange',
        manual: 'old (event, value) has no ui-sdk Toggle equivalent; use the group or onPressedChange',
      },
    ],
  },
  {
    component: 'Tabs',
    props: {},
    handlers: [
      { from: 'onChange', to: 'onValueChange', args: ['event', 'next'] },
      // 4.x Tabs already had onValueChange(value, event): same name, second argument becomes details
      { from: 'onValueChange', to: 'onValueChange', args: ['next', 'event'] },
    ],
  },
  { component: 'Pagination', props: {}, handlers: [{ from: 'onChange', to: 'onPageChange', args: ['event', 'next'] }] },
  {
    component: 'RadioButtonGroup',
    props: {},
    handlers: [{ from: 'setRadioValueFn', to: 'onValueChange', args: ['next'], keepValueControlled: true }],
  },
  { component: 'StarRating', props: {}, handlers: [{ from: 'onChange', to: 'onValueChange', args: ['wrap:value'] }] },
  { component: 'DatePicker', props: {}, handlers: [{ from: 'onChange', to: 'onValueChange', args: ['next'] }] },
  {
    component: 'DateRangePicker',
    props: {},
    handlers: [{ from: 'onChange', to: 'onValueChange', args: ['next', 'details.origin'] }],
  },
  {
    component: 'DateTimePicker',
    props: {},
    handlers: [{ from: 'onChange', to: 'onValueChange', args: ['details.date', 'details.time', 'next ?? void 0'] }],
  },
  {
    component: 'RichTextEditor',
    props: {},
    handlers: [{ from: 'onChange', to: 'onValueChange', args: ['next', 'details.plainText'] }],
  },
  { component: 'TogglerWithText', props: {}, handlers: [{ from: 'onChange', to: 'onValueChange', args: ['next'] }] },
  {
    component: 'TreeView',
    props: { selected: 'value', defaultSelected: 'defaultValue' },
    handlers: [
      { from: 'onNodeSelect', to: 'onValueChange', args: ['event', 'next'] },
      { from: 'onNodeToggle', to: 'onExpandedChange', args: ['event', 'next'] },
    ],
  },
  // open family
  { component: 'Collapse', props: { isOpen: 'open' }, handlers: [] },
  {
    component: 'DropdownMenu',
    props: { isOpen: 'open' },
    handlers: [{ from: 'toggleIsOpen', to: 'onOpenChange', args: [], open: true }],
  },
  {
    component: 'PopoverModal',
    props: { isOpen: 'open' },
    handlers: [{ from: 'onClose', to: 'onOpenChange', args: [], open: true }],
  },
  {
    component: 'Menu',
    props: {},
    handlers: [{ from: 'onClose', to: 'onOpenChange', args: ['event', 'details.reason'], open: true }],
  },
  {
    component: 'Snackbar',
    props: {},
    handlers: [{ from: 'onClose', to: 'onOpenChange', args: ['event', 'details.reason'], open: true }],
  },
  ...['AppBar', 'Toolbar', 'MenuItem'].map((component) => ({
    component,
    props: {},
    handlers: [
      {
        from: 'component',
        removeLiteral: true,
        manual: 'remove the ignored root override and preserve any expression side effects',
      },
    ],
  })),
];

/** Excluded by owner decision D8 (2026-12-11): ModalResponse callbacks stay. */
export const EXCLUDED = { Modal: ['onClose'], Drawer: ['onClose'] };

export const RULES_BY_COMPONENT = new Map(RULES.map((r) => [r.component, r]));
