// @vitest-environment jsdom
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { createTransform } from './controlled-props/index.mjs';
import { createReport, ts } from './lib/common.mjs';

const run = (source: string) => {
  const report = createReport('controlled-props');
  const input = `import { vi } from 'vitest';\n${source}`;
  const output = createTransform()('/x/_live.spec.tsx', input, report);
  return { input, output, report };
};

describe('controlled-props: live Vitest doubles', () => {
  it('adapts the PartnerApiTester input mock at the native input', () => {
    const { output, report } = run(`
      vi.mock("@rankingcoach/vanguard/Input", async (importOriginal) => ({
        ...(await importOriginal<typeof import("@rankingcoach/vanguard/Input")>()),
        Input: ({ label, value, onChange }: any) => (
          <label>{label}<input value={value} onChange={onChange} /></label>
        ),
      }));
    `);
    expect(output).toContain('{ label, value, onValueChange }');
    expect(output).toMatch(/onValueChange\?\.\(\w+\.currentTarget\.value, \{ reason: 'input-change', event: \w+\.nativeEvent/);
    expect(output).not.toContain('cancel()');
    expect(report.skipped).toEqual([]);
  });

  it('adapts the AccountSelectionHeaderCell checkbox mock and its inline prop type', () => {
    const { output, report } = run(`
      vi.mock("@rankingcoach/vanguard/CheckBox", async (importOriginal) => {
        const actual = await importOriginal<typeof import("@rankingcoach/vanguard/CheckBox")>();
        return {
          ...actual,
          CheckBox: ({ checked, intermediate, testId, onChange }: {
            checked?: boolean; intermediate?: boolean; testId?: string; onChange?: () => void;
          }) => (
            <button type="button" data-testid={testId} data-checked={String(!!checked)}
              data-intermediate={String(!!intermediate)} onClick={onChange} />
          ),
        };
      });
    `);
    expect(output).toContain('onCheckedChange?: import("@rankingcoach/vanguard/CheckBox").CheckBoxProps["onCheckedChange"]');
    expect(output).toContain('onCheckedChange?.(!checked,');
    expect(output).toContain("reason: 'press'");
    expect(output).toContain('get canceled()');
    expect(report.skipped).toEqual([]);
  });

  it('reports Space, pointer and programmatic activation with distinct sources', () => {
    const { output, report } = run(`
      vi.mock('@rankingcoach/vanguard/CheckBox', () => ({
        CheckBox: ({ checked, onChange }: any) => <button type="button" onClick={onChange} />,
      }));
    `);
    expect(report.skipped).toEqual([]);
    const { outputText } = ts.transpileModule(output, {
      compilerOptions: { jsx: ts.JsxEmit.React, module: ts.ModuleKind.CommonJS },
      fileName: 'mock.tsx',
    });
    const loadMock = vi.fn();
    new Function('require', 'exports', 'React', outputText)(() => ({ vi: { mock: loadMock } }), {}, React);
    const { CheckBox } = loadMock.mock.calls[0][1]();
    const onCheckedChange = vi.fn();
    const view = render(React.createElement(CheckBox, { checked: false, onCheckedChange }));
    try {
      const button = view.getByRole('button');
      button.focus();
      fireEvent.keyDown(button, { key: ' ', code: 'Space' });
      const nativeClickAllowed = fireEvent.keyUp(button, { key: ' ', code: 'Space' });
      if (nativeClickAllowed) fireEvent.click(button, { detail: 0 });
      fireEvent.click(button, { detail: 1 });
      fireEvent.click(button, { detail: 0 });
      expect(onCheckedChange.mock.calls.map(([value, details]) => [value, details.reason, details.source])).toEqual([
        [true, 'press', 'keyboard'],
        [true, 'press', 'mouse'],
        [true, 'press', 'virtual'],
      ]);
      expect(onCheckedChange.mock.calls[0][1].event).toBeInstanceOf(KeyboardEvent);
    } finally {
      view.unmount();
    }
  });

  it('leaves a checkbox double with its own keyboard handler for review', () => {
    const { input, output, report } = run(`
      vi.mock('@rankingcoach/vanguard/CheckBox', () => ({
        CheckBox: ({ checked, onChange }: any) => (
          <button type="button" onClick={onChange} onKeyUp={otherHandler} />
        ),
      }));
    `);
    expect(output).toBe(input);
    expect(report.skipped.map(({ reason }: { reason: string }) => reason)).toEqual(['mock-checkbox-keyboard-unresolved']);
  });

  it('keeps escaped callback bindings and nonliteral factories for manual review', () => {
    const { input, output, report } = run(`
      vi.mock("@rankingcoach/vanguard/Input", () => doubles);
      vi.mock("@rankingcoach/vanguard/Tabs", () => ({ Tabs: ({ onChange }: any) => send(onChange) }));
      vi.mock("@rankingcoach/vanguard/DatePicker", () => ({ DatePicker: (props: Props) => {
        captures.set(props.label, props);
        return <input />;
      } }));
    `);
    expect(output).toBe(input);
    expect(report.skipped.map(({ reason }: { reason: string }) => reason)).toEqual([
      'mock-factory-not-literal', 'mock-handler-use-unresolved', 'mock-props-escape',
    ]);
  });
});

it('takes the callback out of spread props and looks up the original select option', () => {
  const { output, report } = run(`
    vi.mock('@rankingcoach/vanguard/Select', () => ({ Select: ({ options, ...props }: any) => (
      <select {...props}>{options.map((option: any) => <option value={option.value}>{option.title}</option>)}</select>
    ) }));
    vi.mock('@rankingcoach/vanguard/Textarea', () => ({ Textarea: ({ label, ...props }: any) => (
      <textarea aria-label={label} {...props} />
    ) }));
  `);
  expect(output).toContain('{ options, onValueChange, ...props }');
  expect(output).toContain('{ label, onValueChange, ...props }');
  expect(output).toContain('<select {...props} onChange={(event) =>');
  expect(output).toContain('String(candidate.value) === event.currentTarget.value');
  expect(output).toContain('onValueChange?.(selectedOption.value,');
  expect(output).toContain('option: selectedOption');
  expect(output).toContain('<textarea aria-label={label} {...props} onChange={(event) =>');
  expect(report.skipped).toEqual([]);
});

it('adapts a Tabs button and keeps duplicate or shadowed handlers for review', () => {
  const { output, report } = run(`
    vi.mock('@rankingcoach/vanguard/Tabs', () => ({ Tabs: ({ tabs, onChange }: any) =>
      <div>{tabs.map((tab: any) => <button onClick={(event) => onChange(event, tab.value)} />)}</div>
    }));
    vi.mock('@rankingcoach/vanguard/CheckBox', () => ({ CheckBox: ({ checked, onChange }: any) =>
      [true].map((checked) => <button type="button" onClick={onChange} />)
    }));
    function otherRunner(vi: any) {
      vi.mock('@rankingcoach/vanguard/Input', () => ({ Input: ({ onChange }: any) => <input onChange={onChange} /> }));
    }
  `);
  expect(output).toContain('onValueChange?.(tab.value,');
  expect(output).toContain("reason: 'item-press', event: event.nativeEvent");
  expect(output).toContain('[true].map((checked) => <button type="button" onClick={onChange} />)');
  expect(output).toContain('<input onChange={onChange} />');
  expect(report.skipped.map(({ reason }: { reason: string }) => reason)).toEqual(['mock-handler-use-unresolved']);
});

it('reports unresolved exports, mixed handlers and custom native select options', () => {
  const { input, output, report } = run(`
    vi.mock('@rankingcoach/vanguard/Input', () => ({ ...replacements }));
    vi.mock('@rankingcoach/vanguard/Input', () => ({ Input: ({ onChange, onValueChange }: any) =>
      <input onChange={onChange ?? onValueChange} />
    }));
    vi.mock('@rankingcoach/vanguard/Select', () => ({ Select: ({ options, ...props }: any) => (
      <select {...props}><option value="other">Another choice</option></select>
    ) }));
  `);
  expect(output).toBe(input);
  expect(report.skipped.map(({ reason }: { reason: string }) => reason)).toEqual([
    'mock-export-unresolved', 'mock-old-and-new-prop', 'mock-select-option-mapping-unresolved',
  ]);
});

it('keeps the native select adapter valid in JavaScript', () => {
  const report = createReport('controlled-props');
  const output = createTransform()('/x/_live.spec.jsx', `
    import { vi } from 'vitest';
    vi.mock('@rankingcoach/vanguard/Select', () => ({ Select: ({ options, ...props }) => (
      <select {...props}>{options.map(option => <option value={option.value}>{option.title}</option>)}</select>
    ) }));
  `, report);
  expect(output).toContain('.find((candidate) =>');
  expect(output).not.toContain('typeof options');
  expect(report.skipped).toEqual([]);
});
