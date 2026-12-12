import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { main } from './cli.mjs';
import { createTransform } from './controlled-props/index.mjs';
import { createReport, ts } from './lib/common.mjs';

const file = path.resolve('codemods/adapter-fixture.tsx');
const types = path.resolve('codemods/adapter-types.d.ts');
const declarations = `
declare module 'react' {
  export function useState<T>(initial: T): [T, (next: T) => void];
}
declare namespace React { interface MouseEvent { readonly nativeEvent: globalThis.MouseEvent; } }
declare module 'vanguard' {
  export function ToggleButtonGroup(props: { onValueChange: (value: string, details: { event?: MouseEvent | KeyboardEvent }) => void }): any;
  export function Switch(props: { checked?: boolean | "loading" }): any;
  export function Collapse(props: { open: boolean }): any;
  export function Slider(props: { value?: number | number[]; onValueChange: (value: number | number[] | undefined, details: { event?: Event; activeThumb?: number }) => void }): any;
}
`;

const migrate = (input: string) => {
  const report = createReport('controlled-props');
  const output = createTransform()(file, input, report);
  return { output, report };
};

const typeErrors = (output: string) => {
  const options = { strict: true, noEmit: true, types: [], jsx: ts.JsxEmit.Preserve, target: ts.ScriptTarget.ESNext };
  const host = ts.createCompilerHost(options);
  const readFile = host.readFile;
  host.readFile = (name: string) => name === file ? output : name === types ? declarations : readFile(name);
  const program = ts.createProgram([file, types], options, host);
  return program.getSemanticDiagnostics(program.getSourceFile(file))
    .map((diagnostic: { messageText: string }) => ts.flattenDiagnosticMessageText(diagnostic.messageText, ' '));
};

describe('controlled-props: legacy event adapters', () => {
  it.each([
    ['', 'reportEvent'],
    ['const handler: () => void = reportEvent;', 'handler'],
  ])('keeps a zero-arity annotated callback that reads its arguments via %s', (alias, callback) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codemod-imported-arguments-'));
    try {
      const tsconfig = path.join(dir, 'tsconfig.json');
      fs.writeFileSync(tsconfig, JSON.stringify({
        compilerOptions: { strict: true, jsx: 'preserve', types: [] },
      }));
      fs.writeFileSync(path.join(dir, 'handler.ts'), `
        export const audit: () => void = function () { save(arguments[0]); };
      `);
      fs.writeFileSync(path.join(dir, 'handlers.ts'), "export { audit as record } from './handler';");
      const file = path.join(dir, 'fixture.tsx');
      const input = `import { Input } from 'vanguard';
        import { record as reportEvent } from './handlers';
        ${alias}
        <Input onChange={${callback}} />;
      `;
      fs.writeFileSync(file, input);
      const report = createReport('controlled-props');
      expect(createTransform({ tsconfig })(file, input, report)).toBe(input);
      expect(report.skipped.map((site: { reason: string }) => site.reason)).toEqual(['callback-reads-arguments']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('lets imported zero-argument signatures drive the adapter and evaluates the handler at render time', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codemod-project-'));
    try {
      fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({
        compilerOptions: { strict: true, jsx: 'preserve', types: [] },
      }));
      fs.writeFileSync(path.join(dir, 'handlers.ts'), `
        export const getHandlers = () => ({ toggle: () => undefined });
        export type Selection = { onToggle: () => void };
        export function trace() { return arguments[0]; }
      `);
      const fixture = path.join(dir, 'fixture.tsx');
      fs.writeFileSync(fixture, `
        import { CheckBox, Snackbar, Switch } from 'vanguard';
        import { getHandlers, type Selection, trace } from './handlers';
        function Demo(selection: Selection) {
          const handler = getHandlers();
          const { toggle } = handler;
          return <><CheckBox onChange={selection.onToggle} /><Snackbar onClose={handler.toggle} />
            <Switch onChange={toggle} /><Switch onChange={trace} /></>;
        }
      `);
      const log = path.join(dir, 'report.json');
      await main(['controlled-props', fixture, '--write', '--quiet', '--json', log]);
      const output = fs.readFileSync(fixture, 'utf8');
      expect(output).toContain('onChange={selection.onToggle}');
      expect(output).toContain('onOpenChange={((capturedHandler) => (open) => { if (!open) capturedHandler?.(); })(handler.toggle)}');
      expect(output).toContain('onCheckedChange={() => toggle?.()}');
      expect(output).toContain('onChange={trace}');
      expect(JSON.parse(fs.readFileSync(log, 'utf8')).skipped.map((site: { reason: string }) => site.reason))
        .toEqual(['callback-implementation-unresolved', 'callback-reads-arguments']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('guards a missing event for a handler that requires a React event and flags the native conversion', () => {
    const { output, report } = migrate(`
      import { ToggleButtonGroup } from 'vanguard';
      const track = (event: React.MouseEvent, value: string) => record(event, value);
      declare function record(event: React.MouseEvent, value: string): void;
      export const element = <ToggleButtonGroup onChange={track} />;
    `);
    expect(typeErrors(output)).toEqual([]);
    expect(output).toContain('if (details.event === undefined) return');
    expect(report.flagged.map((site: { reason: string }) => site.reason)).toEqual(['native-event']);
  });

  it('passes null for an absent imperative Slider event when the legacy handler accepts null', () => {
    const { output } = migrate(`
      import { Slider } from 'vanguard';
      const track = (event: Event | null) => record(event);
      declare function record(event: Event | null): void;
      export const element = <Slider onChange={track} />;
    `);
    expect(typeErrors(output)).toEqual([]);
    expect(output).toContain('track(details.event ?? null)');
  });
});

describe('controlled-props: destructured checked values', () => {
  it.each([
    'async ({ target }) => { await ready; save(target.checked); }',
    '({ target }) => queueMicrotask(() => save(target.checked))',
    'async ({ target }) => { do { save(target.checked); await ready; } while (retry); }',
  ])('leaves a deferred target read for review: %s', (handler) => {
    const input = `import { Switch } from 'vanguard'; <Switch onChange={${handler}} />;`;
    const { output, report } = migrate(input);
    expect(output).toBe(input);
    expect(report.skipped.map((site: { reason: string }) => site.reason)).toEqual(['deferred-event-target-read']);
  });

  it('still converts a checked read that occurs before an await', () => {
    const input = `import { Switch } from 'vanguard';
      <Switch onChange={async ({ target }) => { save(target.checked); await ready; }} />;`;
    const { output, report } = migrate(input);
    expect(output).toContain('onCheckedChange={async (checked) => { save(checked); await ready; }}');
    expect(report.skipped).toEqual([]);
  });

  it.each([
    '({ target }) => { restoreSwitch(); save(target.checked); }',
    '({ target }) => save(restoreSwitch(), target.checked)',
    '(event) => { restoreSwitch(); save(event.target.checked); }',
  ])('leaves a checked read after synchronous work for review: %s', (handler) => {
    const input = `import { Switch } from 'vanguard'; <Switch onChange={${handler}} />;`;
    const { output, report } = migrate(input);
    expect(output).toBe(input);
    expect(report.skipped.map((site: { reason: string }) => site.reason)).toEqual(['late-event-target-read']);
  });

  it.each(['{ target }', '{ currentTarget: target }'])('takes checked from the value for %s', (param) => {
    const input = `import { CheckBox } from 'vanguard';
      <CheckBox onChange={(${param}) => save(target.checked)} />;`;
    const { output, report } = migrate(input);
    expect(output).toContain('onCheckedChange={(checked) => save(checked)}');
    expect(report.flagged).toEqual([]);
  });

  it('keeps the native-event flag when the destructured target escapes', () => {
    const { output, report } = migrate(`import { CheckBox } from 'vanguard';
      <CheckBox onChange={({ target }) => save(target, target.checked)} />;`);
    expect(output).toContain('details.event');
    expect(report.flagged.map((site: { reason: string }) => site.reason)).toEqual(['native-event']);
  });
});

describe('controlled-props: close handler evaluation', () => {
  it.each(['makeClose()', 'handlers.close'])('evaluates a close expression %s once during render', (expression) => {
    const { output } = migrate(`
      import { DropdownMenu } from 'vanguard';
      export function Demo() {
        let selection = 'render';
        const makeClose = () => {
          record('factory');
          const snapshot = selection;
          return () => record(snapshot);
        };
        const handlers = { get close() { return makeClose(); } };
        const element = <DropdownMenu toggleIsOpen={${expression}} />;
        selection = 'close';
        return element;
      }
    `);
    const result = ts.transpileModule(output, {
      compilerOptions: { jsx: ts.JsxEmit.React, jsxFactory: 'createElement', module: ts.ModuleKind.CommonJS },
      fileName: 'fixture.tsx',
    });
    const exports = {} as { Demo: () => { onOpenChange: (open: boolean) => void } };
    const calls: string[] = [];
    new Function('require', 'exports', 'createElement', 'record', result.outputText)(
      () => ({ DropdownMenu: 'menu' }), exports, (_component: string, props: unknown) => props,
      (value: string) => calls.push(value),
    );

    const { onOpenChange } = exports.Demo();
    expect(calls).toEqual(['factory']);
    onOpenChange(true);
    onOpenChange(false);
    onOpenChange(false);
    expect(calls).toEqual(['factory', 'render', 'render']);
  });
});

describe('controlled-props: nullable legacy boolean names', () => {
  it('coalesces an optional Switch and required Collapse, while keeping a definite boolean concise', () => {
    const { output } = migrate(`
      import { Switch, Collapse } from 'vanguard';
      export function Demo(props: { enabled?: boolean; expanded: boolean | null; ready: boolean }) {
        return <><Switch value={props.enabled} /><Collapse isOpen={props.expanded} /><Switch value={props.ready} /></>;
      }
    `);
    expect(typeErrors(output)).toEqual([]);
    expect(output).toContain('<Switch checked={props.enabled ?? false} />');
    expect(output).toContain('<Collapse open={props.expanded ?? false} />');
    expect(output).toContain('<Switch checked={props.ready} />');
  });

  it('uses the checked value directly when a legacy Switch handler reads currentTarget.checked', () => {
    const { output } = migrate(`
      import { Switch } from 'vanguard';
      function Demo(record: { enabled?: boolean }) {
        return <Switch value={record.enabled} onChange={(event) => save(event.currentTarget.checked)} />;
      }
    `);
    expect(output).toContain('checked={record.enabled ?? false} onCheckedChange={(checked) => save(checked)}');
  });

  it('treats a literal missing Switch value as explicitly off', () => {
    const { output } = migrate(`import { Switch } from 'vanguard'; <Switch value={undefined} />;`);
    expect(typeErrors(output)).toEqual([]);
    expect(output).toContain('<Switch checked={false}');
  });
});

describe('controlled-props: Slider values', () => {
  it('guards a scalar inline handler inferred from React useState like BudgetUsageSlider', () => {
    const { output } = migrate(`
      import { Slider } from 'vanguard';
      import { useState } from 'react';
      export function Demo({ initialValue = 0 }: { initialValue?: number }) {
        const [innerValue, setInnerValue] = useState(initialValue);
        return <Slider value={innerValue} onChange={(_event, value) => setInnerValue(value + 1)} />;
      }
    `);
    expect(typeErrors(output)).toEqual([]);
    expect(output).toContain("if (typeof value !== 'number') return");
  });

  it('guards a typed scalar handler reference without applying the guard to range callbacks', () => {
    const input = `
      import { Slider } from 'vanguard';
      const track = (_event: Event | null, value: number) => value.toFixed();
      <Slider value={50} onChange={track} />;
    `;
    const { output } = migrate(input);
    expect(typeErrors(output)).toEqual([]);
    expect(output).toContain("if (typeof value !== 'number') return");

    const range = migrate(`
      import { Slider } from 'vanguard';
      <Slider value={[1, 2]} onChange={(_event, value) => record(value)} />;
      declare function record(value: number | number[] | undefined): void;
    `);
    expect(typeErrors(range.output)).toEqual([]);
    expect(range.output).not.toContain("typeof value");
  });
});

it('flags an arity-changing adapter when the callback reads arguments', () => {
  const { output, report } = migrate(`
    import { ToggleButtonGroup } from 'vanguard';
    function track() { record(arguments[1]); }
    <ToggleButtonGroup onChange={track} />;
  `);
  expect(output).toContain('onChange={track}');
  expect(report.skipped.map((site: { reason: string }) => site.reason)).toEqual(['callback-reads-arguments']);
});


describe('controlled-props: R1-18 lexical bindings', () => {
  it.each(['tracker.track', "tracker['track']"])('flags an arity-changing method reference %s', (handler) => {
    const input = `
      import { ToggleButtonGroup } from 'vanguard';
      const tracker = { track() { const selected = () => arguments[1]; record(selected()); } };
      <ToggleButtonGroup onChange={${handler}} />;
    `;
    const { output, report } = migrate(input);
    expect(output).toBe(input);
    expect(report.skipped.map((site: { reason: string }) => site.reason)).toEqual(['callback-reads-arguments']);
  });

  it('coalesces a shadowed undefined without replacing its runtime value', () => {
    const { output } = migrate(`
      import { Switch, Collapse } from 'vanguard';
      function Demo(undefined: boolean | undefined) {
        return <><Switch value={undefined} /><Collapse isOpen={undefined} /></>;
      }
    `);
    expect(typeErrors(output)).toEqual([]);
    expect(output).toContain('<Switch checked={undefined ?? false} />');
    expect(output).toContain('<Collapse open={undefined ?? false} />');
  });
});
