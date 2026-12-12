import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createTransform } from './controlled-props/index.mjs';
import { RULES } from './controlled-props/rules.mjs';
import { renderRulesTable } from './controlled-props/table.mjs';
import { createReport, ts } from './lib/common.mjs';

type Site = { reason: string; detail: string };
const run = (input: string, options = {}) => {
  const report = createReport('controlled-props');
  const output = createTransform(options)('/x/file.tsx', input, report);
  return { output, report };
};
const imp = (names: string, from = 'vanguard') => `import { ${names} } from '${from}';\n`;

it('removes literal ignored component props, flags the rest and preserves existing MenuItem spreads', () => {
  const spreads = `
    <Item {...(isActiveRoute && { selected: isActiveRoute(accountRoute), useActiveIcon: isActiveRoute(accountRoute) })} />;
    <Item {...(isActiveRoute && { selected: isActiveRoute(navRoute), useActiveIcon: isActiveRoute(navRoute) })} />;
  `;
  const input = imp('AppBar, Toolbar, MenuItem as Item') + `
    <AppBar component="div" />;
    <Toolbar {...rest} component={chooseTag()} />;
    <Item component="a" />;${spreads}`;
  const { output, report } = run(input);
  expect(output).toBe(imp('AppBar, Toolbar, MenuItem as Item') + `
    <AppBar />;
    <Toolbar {...rest} component={chooseTag()} />;
    <Item />;${spreads}`);
  expect(report.counts).toMatchObject({ 'removed AppBar.component': 1, 'removed MenuItem.component': 1 });
  expect(report.skipped.map(({ reason, detail }: Site) => [reason, detail.split(':')[0]])).toEqual([
    ['manual-by-rule', 'Toolbar.component'],
  ]);
});

it('removes an ignored component prop only when its value is a literal and no spread is present', () => {
  const input = imp('AppBar, Toolbar, MenuItem') + `
    <AppBar position="static" component={'header'} color="default" />;
    <Toolbar component={\`nav\`}>{children}</Toolbar>;
    <MenuItem
      component="li"
      onClick={close}
    />;
    <MenuItem component={Link} to="/x" />;
    <MenuItem component={tags.li} />;
    <Toolbar component={pick()} />;
    <Toolbar component={\`\${tag}\`} />;
    <AppBar {...props} component="div" />;
  `;
  const { output, report } = run(input);
  expect(output).toBe(imp('AppBar, Toolbar, MenuItem') + `
    <AppBar position="static" color="default" />;
    <Toolbar>{children}</Toolbar>;
    <MenuItem
      onClick={close}
    />;
    <MenuItem component={Link} to="/x" />;
    <MenuItem component={tags.li} />;
    <Toolbar component={pick()} />;
    <Toolbar component={\`\${tag}\`} />;
    <AppBar {...props} component="div" />;
  `);
  expect(report.counts).toMatchObject({
    'removed AppBar.component': 1,
    'removed Toolbar.component': 1,
    'removed MenuItem.component': 1,
  });
  expect(report.skipped.map(({ reason, detail }: Site) => [reason, detail.split(':')[0]])).toEqual([
    ['manual-by-rule', 'MenuItem.component'],
    ['manual-by-rule', 'MenuItem.component'],
    ['manual-by-rule', 'Toolbar.component'],
    ['manual-by-rule', 'Toolbar.component'],
    ['manual-by-rule', 'AppBar.component'],
  ]);
});

it('flags the removed component prop in a literal JSX spread', () => {
  const input = imp('Toolbar') + `
    <Toolbar {...{ className: 'nav', component: 'nav' }} />;
    <Toolbar {...{ ...{ component: preserveSideEffect() }, className: 'nav' }} />;
    <Toolbar {...{ ['component']: 'nav' }} />;
    <Toolbar {...{ className: 'nav' }} />;
  `;
  const { output, report } = run(input);
  expect(output).toBe(input);
  expect(report.skipped.map(({ reason, detail }: Site) => [reason, detail.split(':')[0]])).toEqual([
    ['manual-by-rule', 'Toolbar.component'],
    ['manual-by-rule', 'Toolbar.component'],
    ['manual-by-rule', 'Toolbar.component'],
  ]);
});

describe('controlled-props: input → output', () => {
  const cases: [string, string, string][] = [
    [
      'Collapse: keep ListPageActions’s existing false fallback',
      `${imp('Collapse')}<Collapse isOpen={showFilters ?? false} />`,
      `${imp('Collapse')}<Collapse open={showFilters ?? false} />`,
    ],
    [
      'Switch: keep SchedulingCard’s optional chain and false fallback',
      `${imp('Switch')}<Switch value={schedulingData?.shouldShowDuringOpeningHours ?? false} />`,
      `${imp('Switch')}<Switch checked={schedulingData?.shouldShowDuringOpeningHours ?? false} />`,
    ],
    ...(['autoDetectLocale', 'genderNeutralWriting'] as const).map<[string, string, string]>((value) => [
      `Switch: keep EditAssistantGeneralSettings’s fallback for ${value}`,
      `${imp('Switch')}<Switch value={${value} ?? false} onChange={() => save()} />`,
      `${imp('Switch')}<Switch checked={${value} ?? false} onCheckedChange={() => save()} />`,
    ]),
    ...(['serveModel ?? undefined', '(serveModel ?? undefined) ?? undefined'] as const).map<[string, string, string]>((value) => [
      `RadioButtonGroup: replace redundant undefined fallbacks in ${value}`,
      `${imp('RadioButtonGroup')}<RadioButtonGroup options={[{ value: 'a', labelText: 'A' }]} value={${value}} setRadioValueFn={save} />`,
      `${imp('RadioButtonGroup')}<RadioButtonGroup options={[{ value: 'a', labelText: 'A' }]} value={serveModel ?? null} onValueChange={save} />`,
    ]),
    [
      'Input: inline handler reading e.target.value gets the value',
      `${imp('Input')}<Input value={a} onChange={(e) => setA(e.target.value)} />`,
      `${imp('Input')}<Input value={a} onValueChange={(value) => setA(value)} />`,
    ],
    [
      'Input: picks a free name when `value` is taken in the handler',
      `${imp('Input')}<Input onChange={(e) => set({ value, next: e.target.value })} />`,
      `${imp('Input')}<Input onValueChange={(nextValue) => set({ value, next: nextValue })} />`,
    ],
    [
      'Select: extra old argument comes from details',
      `${imp('Select')}<Select onChange={(e, opt) => pick(opt)} />`,
      `${imp('Select')}<Select onValueChange={(_value, { option: opt }) => pick(opt)} />`,
    ],
    [
      'Select: aliased import from a subpath',
      `${imp('Select as VSelect', '@rankingcoach/vanguard/Select')}<VSelect onChange={(e) => go(e.target.value)} />`,
      `${imp('Select as VSelect', '@rankingcoach/vanguard/Select')}<VSelect onValueChange={(value) => go(value)} />`,
    ],
    [
      'Switch: value → checked, event.target.checked → checked',
      `${imp('Switch')}<Switch value={on} onChange={(e) => setOn(e.target.checked)} />`,
      `${imp('Switch')}<Switch checked={on ?? false} onCheckedChange={(checked) => setOn(checked)} />`,
    ],
    [
      'CheckBox: handler reference gets an adapter',
      `${imp('CheckBox')}<CheckBox checked={c} onChange={handle} />`,
      `${imp('CheckBox')}<CheckBox checked={c} onCheckedChange={(_checked, details) => handle?.(details.event)} />`,
    ],
    [
      'Slider: positional (event, value, thumb)',
      `${imp('Slider')}<Slider onChange={(_, v) => set(v as number)} />`,
      `${imp('Slider')}<Slider onValueChange={(v) => set(v as number)} />`,
    ],
    [
      'Slider: adapter passes the thumb from details',
      `${imp('Slider')}<Slider onChange={this.onSlide} />`,
      `${imp('Slider')}<Slider onValueChange={(value, details) => this.onSlide?.(details.event, value, details.activeThumb)} />`,
    ],
    [
      'StarRating: wrapped { value } argument',
      `${imp('StarRating')}<StarRating value={r} onChange={(e) => setR(e.value)} />`,
      `${imp('StarRating')}<StarRating value={r} onValueChange={(value) => setR(value)} />`,
    ],
    [
      'StarRating: adapter wraps the value',
      `${imp('StarRating')}<StarRating onChange={rate} />`,
      `${imp('StarRating')}<StarRating onValueChange={(value) => rate?.({ value: value })} />`,
    ],
    [
      'RadioButtonGroup: keep a nullable legacy value controlled and rename the setter',
      `${imp('RadioButtonGroup')}<RadioButtonGroup options={[{ value: 'a', labelText: 'A' }]} value={selected} setRadioValueFn={setSelected} />`,
      `${imp('RadioButtonGroup')}<RadioButtonGroup options={[{ value: 'a', labelText: 'A' }]} value={selected ?? null} onValueChange={setSelected} />`,
    ],
    [
      'RadioButtonGroup: preserve a definite falsy value and rewrite the inline setter',
      `${imp('RadioButtonGroup')}<RadioButtonGroup value={0} setRadioValueFn={(selected) => save(selected)} />`,
      `${imp('RadioButtonGroup')}<RadioButtonGroup value={0} onValueChange={(selected) => save(selected)} />`,
    ],
    [
      'DatePicker: same arguments → plain rename',
      `${imp('DatePicker')}<DatePicker value={d} onChange={setD} />`,
      `${imp('DatePicker')}<DatePicker value={d} onValueChange={setD} />`,
    ],
    [
      'DateTimePicker: adapts seconds, formatted time and the optional combined date',
      `${imp('DateTimePicker')}<DateTimePicker onChange={record} />`,
      `${imp('DateTimePicker')}<DateTimePicker onValueChange={(value, details) => record?.(details.date, details.time, value ?? void 0)} />`,
    ],
    [
      'DateTimePicker: inline handlers that only use the date get it from details',
      `${imp('DateTimePicker')}<DateTimePicker onChange={(date) => record(date)} />`,
      `${imp('DateTimePicker')}<DateTimePicker onValueChange={(_value, { date }) => record(date)} />`,
    ],
    [
      'Pagination: onChange → onPageChange',
      `${imp('Pagination')}<Pagination page={p} onChange={(_e, page) => setP(page)} />`,
      `${imp('Pagination')}<Pagination page={p} onPageChange={(page) => setP(page)} />`,
    ],
    [
      'Tabs: 4.x onValueChange(value, event) keeps its name, event comes from details',
      `${imp('Tabs')}<Tabs onValueChange={(v) => setTab(v)} />`,
      `${imp('Tabs')}<Tabs onValueChange={(v) => setTab(v)} />`,
    ],
    [
      'Collapse: isOpen → open',
      `${imp('Collapse')}<Collapse isOpen={open}>x</Collapse>`,
      `${imp('Collapse')}<Collapse open={open ?? false}>x</Collapse>`,
    ],
    [
      'PopoverModal: isOpen → open, onClose runs on close only',
      `${imp('PopoverModal')}<PopoverModal isOpen={o} onClose={close} />`,
      `${imp('PopoverModal')}<PopoverModal open={o ?? false} onOpenChange={(open) => { if (!open) close?.(); }} />`,
    ],
    [
      'PopoverModal: a possibly undefined onClose is called optionally (R1 finding 3)',
      `${imp('PopoverModal')}const onClose = props.onClose;\n<PopoverModal onClose={onClose} />`,
      `${imp('PopoverModal')}const onClose = props.onClose;\n<PopoverModal onOpenChange={(open) => { if (!open) onClose?.(); }} />`,
    ],
    [
      'PopoverModal: a same-name function in another scope does not make an optional prop defined (R1-5 F1)',
      `${imp('PopoverModal')}function close() {}\nfunction Demo({ close }: { close?: () => void }) { return <PopoverModal onClose={close} />; }`,
      `${imp('PopoverModal')}function close() {}\nfunction Demo({ close }: { close?: () => void }) { return <PopoverModal onOpenChange={(open) => { if (!open) close?.(); }} />; }`,
    ],
    [
      'PopoverModal: an optional binding shadows a function inside a switch (R1-9 F3)',
      `${imp('PopoverModal')}function close() {}\nfunction Demo({ cb }: { cb?: () => void }) {
        switch (1) { default: const close = cb; return <PopoverModal onClose={close} />; }
      }`,
      `${imp('PopoverModal')}function close() {}\nfunction Demo({ cb }: { cb?: () => void }) {
        switch (1) { default: const close = cb; return <PopoverModal onOpenChange={(open) => { if (!open) close?.(); }} />; }
      }`,
    ],
    [
      'PopoverModal: a nested var binding shadows a function throughout the containing function',
      `${imp('PopoverModal')}function close() {}\nfunction Demo(cb?: () => void) {
        if (cb) { var close = cb; } return <PopoverModal onClose={close} />;
      }`,
      `${imp('PopoverModal')}function close() {}\nfunction Demo(cb?: () => void) {
        if (cb) { var close = cb; } return <PopoverModal onOpenChange={(open) => { if (!open) close?.(); }} />;
      }`,
    ],
    [
      'Input: a shadowed event parameter keeps its own target access',
      `${imp('Input')}<Input onChange={(e) => { set(e.target.value); list.map((e) => e.target.value); }} />`,
      `${imp('Input')}<Input onValueChange={(value) => { set(value); list.map((e) => e.target.value); }} />`,
    ],
    [
      'Menu: a handler named details stays separate from the change details',
      `${imp('Menu')}<Menu onClose={details} />`,
      `${imp('Menu')}<Menu onOpenChange={(open, nextDetails) => { if (!open) details?.(nextDetails.event, nextDetails.reason); }} />`,
    ],
    [
      'PopoverModal: a handler named open gets a parameter name that does not shadow it (R1-5 F1)',
      `${imp('PopoverModal')}function open() {}\n<PopoverModal onClose={open} />`,
      `${imp('PopoverModal')}function open() {}\n<PopoverModal onOpenChange={(nextOpen) => { if (!nextOpen) open(); }} />`,
    ],
    [
      'Slider: a handler named value gets a non-shadowing parameter name',
      `${imp('Slider')}const value = (e: Event, v: number) => {};\n<Slider onChange={value} />`,
      `${imp('Slider')}const value = (e: Event, v: number) => {};\n<Slider onValueChange={(nextValue, details) => { if (typeof nextValue !== 'number') return; if (details.event === undefined) return; return value(details.event, nextValue); }} />`,
    ],
    [
      'PopoverModal: a handler declared as a function in the file is called directly',
      `${imp('PopoverModal')}const close = () => setOpen(false);\nfunction done() {}\n<PopoverModal onClose={close} /><PopoverModal onClose={done} />`,
      `${imp('PopoverModal')}const close = () => setOpen(false);\nfunction done() {}\n<PopoverModal onOpenChange={(open) => { if (!open) close(); }} /><PopoverModal onOpenChange={(open) => { if (!open) done(); }} />`,
    ],
    [
      'Menu: inline close handler is wrapped',
      `${imp('Menu')}<Menu open={o} onClose={() => setAnchor(null)} />`,
      `${imp('Menu')}<Menu open={o} onOpenChange={(open) => { if (!open) { setAnchor(null); } }} />`,
    ],
    [
      'Menu: block body and async are kept',
      `${imp('Menu')}<Menu onClose={async () => { await save(); }} />`,
      `${imp('Menu')}<Menu onOpenChange={async (open) => { if (!open) { await save(); } }} />`,
    ],
    [
      'Menu: a no-op close handler is only renamed',
      `${imp('Menu')}<Menu onClose={() => undefined} /><Menu onClose={() => {}} />`,
      `${imp('Menu')}<Menu onOpenChange={() => undefined} /><Menu onOpenChange={() => {}} />`,
    ],
    [
      'Autocomplete: (e, v) with e unused',
      `${imp('Autocomplete')}<Autocomplete onChange={(_e, v) => pick(v)} />`,
      `${imp('Autocomplete')}<Autocomplete onValueChange={(v) => pick(v)} />`,
    ],
    [
      'Autocomplete: a strict selectOption check comes from details.reason',
      `${imp('Autocomplete')}<Autocomplete onChange={(_e, value, reason, _oldDetails) => {
  if (!value) return clear();
  if (reason === "selectOption" && "name" in value) pick(value);
}} />`,
      `${imp('Autocomplete')}<Autocomplete onValueChange={(value, { reason }) => {
  if (!value) return clear();
  if (reason === "item-press" && "name" in value) pick(value);
}} />`,
    ],
    [
      'Autocomplete: the reversed comparison is rewritten without renaming a shadowed reason',
      `${imp('Autocomplete')}<Autocomplete onChange={(_e, value, cause) => {
  list.map((cause) => cause === 'selectOption');
  if (('selectOption') === (cause)) pick(value);
}} />`,
      `${imp('Autocomplete')}<Autocomplete onValueChange={(value, { reason: cause }) => {
  list.map((cause) => cause === 'selectOption');
  if (('item-press') === (cause)) pick(value);
}} />`,
    ],
    [
      'ToggleButton: selected → pressed',
      `${imp('ToggleButton')}<ToggleButton value="a" selected={s} />`,
      `${imp('ToggleButton')}<ToggleButton value="a" pressed={s} />`,
    ],
    [
      'TreeView: selected → value, onNodeSelect → onValueChange',
      `${imp('TreeView')}<TreeView selected={id} onNodeSelect={(e, nodeId) => setId(nodeId)} />`,
      `${imp('TreeView')}<TreeView value={id} onValueChange={(nodeId) => setId(nodeId)} />`,
    ],
  ];
  it.each(cases)('%s', (_, input, expected) => {
    expect(run(input).output).toBe(expected);
  });

  it('is idempotent on its own output', () => {
    for (const [, input] of cases) {
      const once = run(input).output;
      expect(run(once).output).toBe(once);
    }
  });
});

describe('controlled-props: adapter arity', () => {
  it('keeps a zero-argument prop for review when its implementation is unknown', () => {
    const input = `${imp('CheckBox')}interface Props { toggle: () => void }
function Demo({ toggle }: Props) { return <CheckBox onChange={toggle} />; }`;
    const { output, report } = run(input);
    expect(output).toBe(input);
    expect(report.skipped.map((site: Site) => site.reason)).toEqual(['callback-implementation-unresolved']);
  });

  it('passes no arguments to a known zero-argument implementation after migration', () => {
    const input = `${imp('CheckBox')}const toggle: () => void = () => undefined;
<CheckBox onChange={toggle} />;`;
    const { output, report } = run(input);
    expect(output).toContain('<CheckBox onCheckedChange={() => toggle()} />;');
    expect(report.skipped).toEqual([]);
  });

  it('keeps only the event for a handler with one declared parameter', () => {
    const input = `${imp('ToggleButtonGroup')}const track = (event: Event) => {};
<ToggleButtonGroup onChange={track} />;`;
    expect(run(input).output).toBe(`${imp('ToggleButtonGroup')}const track = (event: Event) => {};
<ToggleButtonGroup onValueChange={(_value, details) => { if (details.event === undefined) return; return track(details.event); }} />;`);
  });

  it('preserves all mapped arguments for a rest-parameter handler', () => {
    const input = `${imp('ToggleButtonGroup')}const track = (...args: unknown[]) => {};
<ToggleButtonGroup onChange={track} />;`;
    expect(run(input).output).toBe(`${imp('ToggleButtonGroup')}const track = (...args: unknown[]) => {};
<ToggleButtonGroup onValueChange={(value, details) => track(details.event, value)} />;`);
  });
});

describe('controlled-props: handler evaluation (R1-12 F8)', () => {
  it.each([
    ['let binding', 'let close = a;', 'close = b;'],
    ['reassigned parameter', '', 'close = b;'],
    ['destructuring assignment to a parameter', '', '[close] = [b];'],
  ])('keeps the original handler from a %s', (_, declaration, assignment) => {
    const input = `${imp('PopoverModal')}
      const a = () => record('original');
      const b = () => record('replacement');
      export function Demo(close = a) {
        ${declaration && `{ ${declaration}`}
        const element = <PopoverModal onClose={close} />;
        ${assignment}
        return element;
        ${declaration && '}'}
      }
    `;
    const { output } = run(input);
    const { outputText } = ts.transpileModule(output, {
      compilerOptions: { jsx: ts.JsxEmit.React, jsxFactory: 'createElement', module: ts.ModuleKind.CommonJS },
      fileName: 'fixture.tsx',
    });
    const exports = {} as { Demo: () => { onOpenChange: (open: boolean) => void } };
    const calls: string[] = [];
    new Function('require', 'exports', 'createElement', 'record', outputText)(
      () => ({ PopoverModal: 'popover' }),
      exports,
      (_component: string, props: unknown) => props,
      (name: string) => calls.push(name),
    );
    const handler = exports.Demo().onOpenChange;
    handler(true);
    expect(calls).toEqual([]);
    handler(false);
    expect(calls).toEqual(['original']);
  });
});

it('does not rewrap a captured Tabs handler on a second migration', () => {
  const input = `${imp('Tabs')}let select = first; const tab = <Tabs onChange={select} />; select = second;`;
  const { output } = run(input);
  expect(output).toContain('capturedHandler');
  expect(run(output).output).toBe(output);
});

describe('controlled-props: flagged (changed, needs a look)', () => {
  it('handler that reads the old React event beyond target.value gets details.event and a flag', () => {
    const { output, report } = run(
      `${imp('Input')}<Input onChange={(e) => { e.stopPropagation(); setA(e.target.value); }} />`,
    );
    expect(output).toBe(
      `${imp('Input')}<Input onValueChange={(value, { event: e }) => { e.stopPropagation(); setA(value); }} />`,
    );
    expect(report.flagged.map((f: Site) => f.reason)).toEqual(['native-event']);
  });

  it('Menu handler that reads the reason is flagged: 5.0 reports ui-sdk reasons', () => {
    const { output, report } = run(`${imp('Menu')}<Menu onClose={(e, reason) => log(reason)} />`);
    expect(output).toBe(`${imp('Menu')}<Menu onOpenChange={(open, { reason }) => { if (!open) { log(reason); } }} />`);
    expect(report.flagged.map((f: Site) => f.reason)).toEqual(['reason-vocabulary']);
  });

  it('Tabs: a second run leaves 5.0-shaped onValueChange handlers alone', () => {
    for (const input of [
      `${imp('Tabs')}<Tabs onChange={h} />`,
      `${imp('Tabs')}<Tabs onChange={(e, v) => { e.preventDefault(); setTab(v); }} />`,
    ]) {
      const once = run(input).output;
      expect(once).not.toBe(input);
      expect(run(once).output).toBe(once);
    }
  });

  it('Tabs 4.x onValueChange that reads its event', () => {
    const { output, report } = run(`${imp('Tabs')}<Tabs onValueChange={(v, ev) => track(v, ev.type)} />`);
    expect(output).toBe(`${imp('Tabs')}<Tabs onValueChange={(v, { event: ev }) => track(v, ev.type)} />`);
    expect(report.flagged.map((f: Site) => f.reason)).toEqual(['native-event']);
  });
  it("migrates a legacy Tabs SyntheticEvent even when the parameter is named details", () => {
    const { output, report } = run(`${imp('Tabs')}<Tabs onValueChange={(_value, details) => details.stopPropagation()} />`);
    expect(output).toBe(`${imp('Tabs')}<Tabs onValueChange={(_value, { event: details }) => details.stopPropagation()} />`);
    expect(report.flagged.map((site: Site) => site.reason)).toEqual(['native-event']);
  });

  it("flags legacy event destructuring and leaves current ChangeDetails destructuring alone", () => {
    const input = `${imp('Tabs')}<Tabs onValueChange={(_value, { type }) => record(type)} />`;
    const { output, report } = run(input);
    expect(output).toBe(input);
    expect(report.skipped.map((site: Site) => site.reason)).toEqual(['legacy-same-name-callback']);

    const current = `${imp('Tabs')}<Tabs onValueChange={(_value, { reason: why, event }) => record(why, event)} />`;
    const result = run(current);
    expect(result.output).toBe(current);
    expect(result.report.skipped).toEqual([]);
  });
});

describe('controlled-props: left untouched and listed', () => {
  const untouched: [string, string, string][] = [
    ['spread props', `${imp('Select')}<Select {...rest} onChange={h} />`, 'spread-props'],
    [
      'Autocomplete handler that uses the removed reason argument',
      `${imp('Autocomplete')}<Autocomplete onChange={(e, v, reason) => pick(v, reason)} />`,
      'uses-old-argument-3-with-no-5.0-equivalent',
    ],
    [
      'Autocomplete handler that compares selectOption but also reads the raw reason',
      `${imp('Autocomplete')}<Autocomplete onChange={(_e, v, reason) => { if (reason === 'selectOption') pick(v); report(reason); }} />`,
      'uses-old-argument-3-with-no-5.0-equivalent',
    ],
    [
      'Autocomplete handler that compares selectOption but consumes legacy details',
      `${imp('Autocomplete')}<Autocomplete onChange={(_e, v, reason, details) => { if (reason === 'selectOption') pick(v, details.option); }} />`,
      'uses-old-argument-4-with-no-5.0-equivalent',
    ],
    [
      'Autocomplete handler reference (adapter cannot pass the removed arguments)',
      `${imp('Autocomplete')}<Autocomplete onChange={onPick} />`,
      'adapter-cannot-pass-old-arguments-with-no-5.0-equivalent',
    ],
    [
      'Tabs with both onChange and onValueChange',
      `${imp('Tabs')}<Tabs onChange={a} onValueChange={b} />`,
      'old-and-new-prop-both-set',
    ],
    [
      'ToggleButton onChange (manual by rule)',
      `${imp('ToggleButton')}<ToggleButton value="a" onChange={h} />`,
      'manual-by-rule',
    ],
    [
      'DateTimePicker onChange with a spread',
      `${imp('DateTimePicker')}<DateTimePicker {...props} onChange={h} />`,
      'spread-props',
    ],
    ['string-valued callback', `${imp('Input')}<Input onChange="x" />`, 'callback-not-an-expression'],
  ];
  it.each(untouched)('%s', (_, input, reason) => {
    const { output, report } = run(input);
    expect(output).toBe(input);
    expect(new Set(report.skipped.map((s: Site) => s.reason))).toEqual(new Set([reason]));
  });

  it.each([
    ['Autocomplete fourth argument reads reason', 'Autocomplete', 'onChange',
      "(_e, value, reason, _trace = audit(reason)) => { if (reason === 'selectOption') save(value); }"],
    ['Autocomplete third argument has a destructuring default', 'Autocomplete', 'onChange',
      "(_e, value, { kind = audit(value) }) => save(value)"],
    ['Input event default can run even if unused', 'Input', 'onChange', '(event = audit()) => save()'],
    ['Select option default reads the old event', 'Select', 'onChange', '(event, option = audit(event)) => save(option)'],
    ['Tabs retained callback name reads the event only in a default', 'Tabs', 'onValueChange',
      '(value, event, _trace = audit(event.type)) => save(value)'],
  ])('leaves parameter defaults for review: %s', (_, component, prop, callback) => {
    const input = `${imp(component)}<${component} ${prop}={${callback}} />`;
    const { output, report } = run(input);
    expect(output).toBe(input);
    expect(report.skipped.map((site: Site) => site.reason)).toEqual(['callback-parameter-default']);
  });

  it.each(['[{ value: null, labelText: "None" }]', 'options'])(
    'leaves a possibly undefined RadioButtonGroup selection with options %s for review',
    (options) => {
      const input = `${imp('RadioButtonGroup')}<RadioButtonGroup options={${options}} value={selected} setRadioValueFn={setSelected} />`;
      const { output, report } = run(input);
      expect(output).toBe(input);
      expect(report.skipped.map((site: Site) => site.reason)).toEqual(['radio-undefined-with-possible-null-option']);
    },
  );

  it('renames the handler without changing an explicit null selection', () => {
    const element = '<RadioButtonGroup options={[{ value: null, labelText: "None" }]} value={null} setRadioValueFn={save} />';
    const { output, report } = run(imp('RadioButtonGroup') + element);
    expect(output).toBe(imp('RadioButtonGroup') + element.replace('setRadioValueFn', 'onValueChange'));
    expect(report.skipped).toEqual([]);
  });

  it('reports an opaque same-name callback for manual review', () => {
    const input = `${imp('Tabs')}<Tabs onValueChange={(value, details) => forward(value, details)} />`;
    const { output, report } = run(input);
    expect(output).toBe(input);
    expect(report.skipped.map((site: Site) => site.reason)).toEqual(['ambiguous-same-name-callback']);
  });

  it('flags a reassigned Tabs callback even if its initializer looks current', () => {
    const input = `${imp('Tabs')}let change: (value: string, event: React.SyntheticEvent) => void = () => {};
change = (_value, event) => event.stopPropagation();
<Tabs onValueChange={change} />;`;
    const { output, report } = run(input);
    expect(output).toBe(input);
    expect(report.skipped.map((site: Site) => site.reason)).toEqual(['ambiguous-same-name-callback']);
  });

  it('migrates DropdownMenu open state and invokes its legacy toggle only for a close request', () => {
    const { output } = run(`${imp('DropdownMenu')}<DropdownMenu isOpen={visible} toggleIsOpen={toggle} />`);
    expect(output).toBe(`${imp('DropdownMenu')}<DropdownMenu open={visible ?? false} onOpenChange={(open) => { if (!open) toggle?.(); }} />`);
  });

  it('ignores components not imported from Vanguard, and Modal/Drawer onClose (D8)', () => {
    const input = `import { Select } from './my-select';\n${imp('Modal, Drawer')}<Select onChange={h} /><Modal onClose={c} /><Drawer open onClose={c} />`;
    const { output, report } = run(input);
    expect(output).toBe(input);
    expect(report.counts).toEqual({ 'excluded:Modal.onClose': 1, 'excluded:Drawer.onClose': 1 });
  });

  it('--only limits the components', () => {
    const input = `${imp('Collapse, DropdownMenu')}<Collapse isOpen={a} /><DropdownMenu isOpen={b} />`;
    expect(run(input, { only: ['Collapse'] }).output).toBe(
      `${imp('Collapse, DropdownMenu')}<Collapse open={a ?? false} /><DropdownMenu isOpen={b} />`,
    );
  });
});

describe('controlled-props: contract doc', () => {
  it('codemods/parity-contracts.md carries the rules table exactly', () => {
    const doc = fs.readFileSync(path.join(__dirname, 'parity-contracts.md'), 'utf8');
    const between = /<!-- rules-table:start -->\n([\s\S]*?)\n<!-- rules-table:end -->/.exec(doc)?.[1];
    expect(between).toBe(renderRulesTable());
  });

  it('every rule names a component Vanguard exports', () => {
    const index = fs.readFileSync(path.join(__dirname, '../src/index.ts'), 'utf8');
    for (const { component } of RULES) expect(new RegExp(`\\b${component}\\b`).test(index), component).toBe(true);
  });
});

// Coverage C2 rows 30, 35, 80, 81: 5.0 contracts the codemod cannot settle; each site is listed, nothing changes.
describe('controlled-props: 5.0 contracts listed for review', () => {
  const reviewed = (input: string) => {
    const { output, report } = run(input);
    expect(output).toBe(input);
    return report.skipped.map(({ reason, detail }: Site) => [reason, detail]);
  };

  it('lists Slider onChangeCommitted unless the slider is provably scalar', () => {
    expect(
      reviewed(`${imp('Slider')}
        <Slider value={[a, b]} onChangeCommitted={(e, v) => save(v)} />;
        <Slider defaultValue={range} onChangeCommitted={commit} />;
        <Slider value={3} onChangeCommitted={(e, v) => save(v)} />;
        <Slider value={level} onChangeCommitted={(e: Event, v: number) => save(v)} />;
        <Slider value={level} />;
      `),
    ).toEqual([
      ['slider-commit-payload', 'Slider.onChangeCommitted: the value is number | number[]'],
      ['slider-commit-payload', 'Slider.onChangeCommitted: the value is number | number[]'],
    ]);
  });

  it('lists EditSocialMediaLinksForm sites where fieldNames take over fieldBindings or onUrlChange', () => {
    expect(
      reviewed(`${imp('EditSocialMediaLinksForm', '@rankingcoach/vanguard/common/EditSocialMediaLinksForm')}
        <EditSocialMediaLinksForm fieldNames={names} onUrlChange={setUrl} />;
        <EditSocialMediaLinksForm fieldNames={names} fieldBindings={bindings} />;
        <EditSocialMediaLinksForm fieldNames={names} />;
        <EditSocialMediaLinksForm fieldBindings={bindings} onUrlChange={setUrl} />;
      `),
    ).toEqual([
      ['field-names-take-over', 'EditSocialMediaLinksForm: onUrlChange'],
      ['field-names-take-over', 'EditSocialMediaLinksForm: fieldBindings'],
    ]);
  });

  it('lists EditCategories and EditServiceAreasForm searches without onSearchCancel', () => {
    expect(
      reviewed(`${imp('EditCategories', 'vanguard/common/EditCategories')}${imp('EditServiceAreasForm as Areas', 'vanguard/common/EditServiceAreasForm')}
        <EditCategories onSearchChange={search} />;
        <EditCategories onSearchChange={search} onSearchCancel={cancel} />;
        <Areas onSearchChange={search} />;
        <Areas />;
      `),
    ).toEqual([
      ['search-cancel-not-wired', 'EditCategories.onSearchChange'],
      ['search-cancel-not-wired', 'EditServiceAreasForm.onSearchChange'],
    ]);
  });
});

// R1 review 29 F1: the JSX tag is resolved to its binding before any change; a local that shadows the Vanguard import
// (parameter, local const, destructured prop) is not that component, whatever transform would apply.
describe('controlled-props: a local binding that shadows the Vanguard import is left alone', () => {
  it.each([
    ['removal', 'MenuItem', '<MenuItem component="a" />'],
    ['prop rename', 'Collapse', '<Collapse isOpen={open} />'],
    ['handler rename', 'Input', '<Input onChange={(e) => save(e.target.value)} />'],
    ['open-family handler', 'Snackbar', '<Snackbar onClose={() => hide()} />'],
    ['review', 'Slider', '<Slider value={[a, b]} onChangeCommitted={commit} />'],
    ['excluded count', 'Modal', '<Modal onClose={close} />'],
  ])('%s: %s', (_, component, jsx) => {
    for (const scope of [
      `export function Preview(${component}: any) { return ${jsx}; }`,
      `export function Preview() { const ${component} = (p: any) => null; return ${jsx}; }`,
      `export const Preview = ({ ${component} }: { ${component}: any }) => ${jsx};`,
    ]) {
      const input = `${imp(component, '@rankingcoach/vanguard')}${scope}\n`;
      const { output, report } = run(input);
      expect(output, scope).toBe(input);
      expect(report.counts, scope).toEqual({});
      expect(report.skipped.map(({ reason, detail }: Site) => [reason, detail]), scope).toEqual([
        ['shadowed-vanguard-component', component],
      ]);
    }
  });

  it('still migrates the import in the same file outside the shadowing scope', () => {
    const { output } = run(`${imp('MenuItem')}
      export function Preview(MenuItem: any) { return <MenuItem component="a" />; }
      export const Real = () => <MenuItem component="a" />;
    `);
    expect(output).toContain('export function Preview(MenuItem: any) { return <MenuItem component="a" />; }');
    expect(output).toContain('export const Real = () => <MenuItem />;');
  });
});
