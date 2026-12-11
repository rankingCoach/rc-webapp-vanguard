import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Diagnostic } from 'typescript5';
import { describe, expect, it } from 'vitest';
import { createTransform } from './controlled-props/index.mjs';
import { createReport, ts } from './lib/common.mjs';

const declarations = `
declare module 'vanguard' {
  export function Input(props: { onValueChange: (value: string) => void }): unknown;
  export function Tabs(props: { onValueChange: (value: string) => void }): unknown;
  export function ToggleButtonGroup(props: { onValueChange: (value: string) => void }): unknown;
  export function Select(props: {
    onValueChange: (value: string, details: { option: { value: string } }) => void;
  }): unknown;
}
`;

const migrate = (input: string, { useProject = true, checkTypes = false } = {}) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codemod-named-handler-'));
  try {
    const config = path.join(dir, 'tsconfig.json');
    const file = path.join(dir, 'test.tsx');
    const types = path.join(dir, 'types.d.ts');
    const options = { strict: true, noEmit: true, types: [], jsx: ts.JsxEmit.Preserve };
    fs.writeFileSync(config, JSON.stringify({ compilerOptions: { strict: true, types: [], jsx: 'preserve' } }));
    fs.writeFileSync(file, input);
    fs.writeFileSync(types, declarations);
    const report = createReport('controlled-props');
    const output = createTransform({ tsconfig: useProject ? config : undefined })(file, input, report);
    fs.writeFileSync(file, output);
    return {
      output,
      report,
      typeErrors: checkTypes ? ts.createProgram([file, types], options).getSemanticDiagnostics()
        .map((item: Diagnostic) => ts.flattenDiagnosticMessageText(item.messageText, '\n')) : [],
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

describe('controlled-props: private named handlers', () => {
  it.each(['Tabs', 'ToggleButtonGroup'])('drops an unused first parameter for every private %s callback prop', (component) => {
    const { output, report, typeErrors } = migrate(`
      import { ${component} as Control } from 'vanguard';
      declare function save(value: string): void;
      const handle = (_event: Event, chosen: string) => save(chosen);
      export const example = <><Control onChange={handle} /><Control onChange={handle} /></>;
    `, { checkTypes: true });
    expect(output).toContain('const handle = (chosen: string) => save(chosen);');
    expect(output.match(/onValueChange=\{handle\}/g)).toHaveLength(2);
    expect(report.flagged).toEqual([]);
    expect(typeErrors).toEqual([]);
  });

  it('passes the Select option rather than the naked value', () => {
    const { output, report, typeErrors } = migrate(`
      import { Select } from 'vanguard';
      declare function save(value: string): void;
      const choose = (_event: Event, option?: { value: string }) => {
        if (option) save(option.value);
      };
      <Select onChange={choose} />;
    `, { checkTypes: true });
    expect(output).toContain('const choose = (option?: { value: string }) => {');
    expect(output).toContain('onValueChange={(_value, details) => choose(details.option)}');
    expect(report.flagged).toEqual([]);
    expect(typeErrors).toEqual([]);
  });

  it.each(['target', 'currentTarget'])('changes a private Input handler to accept the string from %s.value', (target) => {
    const { output, report, typeErrors } = migrate(`
      import { Input } from 'vanguard';
      declare function save(value: string): void;
      const handle = (event: { ${target}: { value: string } }) => {
        const value = event.${target}.value;
        save(value);
      };
      <Input onChange={handle} />;
    `, { checkTypes: true });
    expect(output).toContain('const handle = (nextValue: string) => {');
    expect(output).toContain('const value = nextValue;');
    expect(output).toContain('onValueChange={handle}');
    expect(report.flagged).toEqual([]);
    expect(typeErrors).toEqual([]);
  });

  it.each([
    ['is called directly', 'handle(new Event("click"), "a");'],
    ['is exported', 'export { handle as onChange };'],
    ['escapes through another reference', 'const ctx = { handle };'],
    ['is also passed to Other.onChange outside this Vanguard callback', '<Other onChange={handle} />;'],
    ['has a JSX use with a spread or competing callback', '<Tabs {...props} onChange={handle} />;'],
    ['is also passed to Tabs.onChange outside this Vanguard callback', 'function Demo(Tabs: any) { return <Tabs onChange={handle} />; }'],
  ])('keeps the declaration when it %s', (reason, otherUse) => {
    const { output, report } = migrate(`
      import { Tabs } from 'vanguard';
      const handle = (_event: Event, value: string) => save(value);
      <Tabs onChange={handle} />;
      ${otherUse}
    `);
    expect(output).toContain('const handle = (_event: Event, value: string) => save(value);');
    expect(report.flagged.map((site: { detail: string }) => site.detail)).toContain(`Tabs.onChange: handler ${reason}`);
  });

  it('requires a project to prove that the declared handler is private', () => {
    const { output, report } = migrate(`
      import { Tabs } from 'vanguard';
      const handle = (_event: Event, value: string) => save(value);
      <Tabs onChange={handle} />;
    `, { useProject: false });
    expect(output).toContain('const handle = (_event: Event, value: string) => save(value);');
    expect(report.flagged.map((site: { detail: string }) => site.detail))
      .toContain('Tabs.onChange: handler could not be resolved in the TypeScript project');
  });

  it('leaves JSX using a local component that shadows Vanguard untouched', () => {
    const input = `
      import { Tabs } from 'vanguard';
      const handle = (_event: Event, value: string) => save(value);
      function Demo(Tabs: any) { return <Tabs onChange={handle} />; }
    `;
    const { output, report } = migrate(input);
    expect(output).toBe(input);
    expect(report.skipped.map((site: { reason: string }) => site.reason)).toEqual(['shadowed-vanguard-component']);
  });

  it('reports a callback supplied by a caller separately from a private arrow', () => {
    const { report } = migrate(`
      import { Tabs } from 'vanguard';
      function Demo({ handle }: { handle: (event: Event, value: string) => void }) {
        return <Tabs onChange={handle} />;
      }
    `);
    expect(report.flagged.map((site: { detail: string }) => site.detail))
      .toContain('Tabs.onChange: handler is supplied by a caller');
  });

  it('keeps an event that the callback still refers to in its return type', () => {
    const { output, report } = migrate(`
      import { Tabs } from 'vanguard';
      const handle = (event: Event, value: string): typeof event | undefined => { save(value); return undefined; };
      <Tabs onChange={handle} />;
    `);
    expect(output).toContain('(event: Event, value: string): typeof event | undefined');
    expect(report.flagged.map((site: { detail: string }) => site.detail))
      .toContain('Tabs.onChange: handler reads the legacy event');
  });

  it.each([
    ['changes the event read timing', 'updateInput(); save(event.target.value);'],
    ['changes the event read timing', 'save(() => event.target.value);'],
    ['uses the event beyond a direct value read', 'event.target.value = "changed";'],
  ])('keeps an Input declaration when changing it %s', (reason, body) => {
    const { output, report } = migrate(`
      import { Input } from 'vanguard';
      const handle = (event: { target: { value: string } }) => { ${body} };
      <Input onChange={handle} />;
    `);
    expect(output).toContain(body);
    expect(report.flagged.map((site: { detail: string }) => site.detail))
      .toContain(`Input.onChange: handler ${reason}`);
  });
});
