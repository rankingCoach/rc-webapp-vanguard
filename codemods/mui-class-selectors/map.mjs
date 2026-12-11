/**
 * Explicit map for the `mui-class-selectors` codemod: a MUI alias class Vanguard 4.0 still emits → the
 * data-attribute selector on the SAME element. Every entry names the source file where the class and the
 * `data-slot` sit on one element; `_mui-class-selectors.spec.ts` re-checks that against src/ so the map
 * cannot drift. An attribute selector has the same specificity as a class (0,1,0), and so does `:is()` of
 * attribute selectors, so a rewritten rule keeps its weight.
 *
 * Only classes Vanguard 4.0 emits on an element with a known slot are mapped. Anything else (generic classes
 * like `MuiPaper-root`, classes 4.0 may no longer emit, modifier classes) is listed, never guessed: mapping a
 * class 4.0 does not emit would switch a dead rc-webapp rule back on.
 */
export const SLOT_MAP = {
  'MuiFormControl-root': {
    to: '[data-slot="text-field"]',
    evidence: 'src/primitives/react/TextField/TextFieldFrame.tsx',
  },
  'MuiInputLabel-root': {
    to: '[data-slot="text-field-label"]',
    evidence: 'src/primitives/react/TextField/TextFieldFrame.tsx',
  },
  'MuiInputBase-root': {
    to: '[data-slot="text-field-input"]',
    evidence: 'src/primitives/react/TextField/TextFieldFrame.tsx',
  },
  'MuiOutlinedInput-root': {
    to: '[data-slot="text-field-input"]',
    evidence: 'src/primitives/react/TextField/TextFieldFrame.tsx',
  },
  'MuiInputBase-input': {
    to: ':is([data-slot="text-field-control"], [data-slot="select-trigger"])',
    evidence: 'src/primitives/react/TextField/InputTextField.tsx',
    slots: ['text-field-control', 'select-trigger'],
  },
  'MuiOutlinedInput-input': {
    to: ':is([data-slot="text-field-control"], [data-slot="select-trigger"])',
    evidence: 'src/primitives/react/TextField/InputTextField.tsx',
    slots: ['text-field-control', 'select-trigger'],
  },
  'MuiOutlinedInput-notchedOutline': {
    to: '[data-slot="text-field-outline"]',
    evidence: 'src/primitives/react/TextField/TextFieldFrame.tsx',
  },
  'MuiFormHelperText-root': {
    to: '[data-slot="text-field-helper"]',
    evidence: 'src/primitives/react/TextField/TextFieldFrame.tsx',
  },
  'MuiSelect-select': {
    to: '[data-slot="select-trigger"]',
    evidence: 'src/primitives/react/TextField/SelectTextField.tsx',
  },
  'MuiToggleButton-root': { to: '[data-slot="toggle-button"]', evidence: 'src/core/ToggleButton/ToggleButton.tsx' },
  'MuiToggleButtonGroup-root': {
    to: '[data-slot="toggle-button-group"]',
    evidence: 'src/core/ToggleButtonGroup/ToggleButtonGroup.tsx',
  },
  'MuiDrawer-paper': { to: '[data-slot="drawer-paper"]', evidence: 'src/primitives/react/Drawer/Drawer.tsx' },
  'MuiSlider-root': { to: '[data-slot="slider"]', evidence: 'src/core/Slider/Slider.tsx' },
  'MuiSlider-rail': { to: '[data-slot="slider-rail"]', evidence: 'src/core/Slider/Slider.tsx' },
  'MuiSlider-track': { to: '[data-slot="slider-track"]', evidence: 'src/core/Slider/Slider.tsx' },
  'MuiSlider-thumb': { to: '[data-slot="slider-thumb"]', evidence: 'src/core/Slider/Slider.tsx' },
  'MuiSlider-markLabel': { to: '[data-slot="slider-mark-label"]', evidence: 'src/core/Slider/Slider.tsx' },
  'MuiLinearProgress-root': { to: '[data-slot="progress-bar"]', evidence: 'src/core/ProgressBar/own-progress-bar.tsx' },
  'MuiLinearProgress-bar': {
    to: '[data-slot="progress-bar-indicator"]',
    evidence: 'src/core/ProgressBar/own-progress-bar.tsx',
  },
  'MuiAccordion-root': { to: '[data-slot="accordion"]', evidence: 'src/core/Accordion/Accordion.tsx' },
  'MuiAccordionSummary-root': { to: '[data-slot="accordion-summary"]', evidence: 'src/core/Accordion/Accordion.tsx' },
  'MuiAccordionSummary-content': {
    to: '[data-slot="accordion-summary-content"]',
    evidence: 'src/core/Accordion/Accordion.tsx',
  },
  'MuiAccordionSummary-expandIconWrapper': {
    to: '[data-slot="accordion-icon"]',
    evidence: 'src/core/Accordion/Accordion.tsx',
  },
  'MuiAccordionDetails-root': { to: '[data-slot="accordion-details"]', evidence: 'src/core/Accordion/Accordion.tsx' },
  'MuiCollapse-root': { to: '[data-slot="collapse"]', evidence: 'src/core/Collapse/Collapse/own-collapse.tsx' },
  'MuiCollapse-wrapperInner': {
    to: '[data-slot="collapse-content"]',
    evidence: 'src/core/Collapse/Collapse/own-collapse.tsx',
  },
  'MuiMenu-root': { to: '[data-slot="menu-popup"]', evidence: 'src/primitives/react/Menu/MenuPopup.tsx' },
  'MuiMenu-paper': { to: '[data-slot="menu-paper"]', evidence: 'src/primitives/react/Menu/MenuPopup.tsx' },
  'MuiMenu-list': {
    to: '[data-slot="menu-list"]',
    evidence: 'src/primitives/react/Menu/MenuPopup.tsx',
    // the class is passed to <MenuList>, which sets the slot on the element that receives it
    slotEvidence: 'src/primitives/react/Menu/MenuList.tsx',
  },
  'MuiMenuItem-root': { to: '[data-slot="menu-option"]', evidence: 'src/primitives/react/Menu/MenuOption.tsx' },
  'MuiPagination-ul': { to: '[data-slot="pagination-list"]', evidence: 'src/core/Pagination/Pagination.tsx' },
  'MuiPaginationItem-root': { to: '[data-slot="pagination-item"]', evidence: 'src/core/Pagination/Pagination.tsx' },
  'MuiBreadcrumbs-separator': {
    to: '[data-slot="breadcrumbs-separator"]',
    evidence: 'src/core/Breadcrumbs/Breadcrumbs.tsx',
  },
  'MuiSnackbar-root': { to: '[data-slot="snackbar"]', evidence: 'src/primitives/react/Snackbar/Snackbar.tsx' },
  'MuiChip-root': { to: '[data-slot="chip"]', evidence: 'src/core/Chip/Chip.tsx' },
  'MuiDateCalendar-root': { to: '[data-slot="date-calendar"]', evidence: 'src/core/DatePicker/DateCalendar.tsx' },
};

/**
 * State classes are rewritten only in a compound selector that also names a mapped part whose element carries
 * the attribute (checked against src/ by the spec). `&.Mui-selected` inside a nested SCSS rule names no part in
 * its own compound and is listed instead.
 */
export const STATE_MAP = {
  'Mui-selected': {
    'toggle-button': '[data-pressed]',
    'menu-option': '[data-selected]',
  },
  'Mui-disabled': {
    'toggle-button': '[data-disabled]',
    'menu-option': '[data-disabled]',
    'select-trigger': '[data-disabled]',
    slider: '[data-disabled]',
  },
};

/** Part slot a mapped part class stands for (for STATE_MAP lookups). */
export const slotOf = (cls) => SLOT_MAP[cls]?.slots?.[0] ?? /data-slot="([^"]+)"/.exec(SLOT_MAP[cls]?.to ?? '')?.[1];
