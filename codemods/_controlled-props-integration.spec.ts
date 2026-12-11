import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createTransform } from './controlled-props/index.mjs';
import { createReport, ts } from './lib/common.mjs';

const file = path.resolve('codemods/adapter-fixture.tsx');
const types = path.resolve('codemods/adapter-types.d.ts');
const declarations = `
declare namespace React { interface MouseEvent { readonly nativeEvent: globalThis.MouseEvent; } }
declare module 'vanguard' {
  export function ToggleButtonGroup(props: { onValueChange: (value: string, details: { event?: MouseEvent | KeyboardEvent }) => void }): any;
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
