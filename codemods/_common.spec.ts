import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createReport, formatReport, guideAnchor, runOnFiles } from './lib/common.mjs';

describe('runOnFiles: output that no longer parses is never written', () => {
  it('lists the file as output-does-not-parse and leaves it untouched, also with --write', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codemod-parse-'));
    const file = path.join(dir, 'a.tsx');
    const ok = path.join(dir, 'b.tsx');
    fs.writeFileSync(file, `f("a");\n`);
    fs.writeFileSync(ok, `f("a");\n`);
    const report = createReport('t');
    const transform = (f: string, text: string) =>
      f === file ? text.replace('"a"', '"[x="y"]"') : text.replace('"a"', '"b"');
    runOnFiles([file, ok], transform, report, { write: true });
    expect(fs.readFileSync(file, 'utf8')).toBe(`f("a");\n`);
    expect(fs.readFileSync(ok, 'utf8')).toBe(`f("b");\n`);
    expect(report.filesChanged).toBe(1);
    expect(report.skipped.map((s: { reason: string }) => s.reason)).toEqual(['output-does-not-parse']);
    fs.rmSync(dir, { recursive: true });
  });
});

describe('guide anchors: every listed site names where the migration guide covers it', () => {
  it.each([
    ['subpath-imports', 'name-without-subpath', 'migration guide §4'],
    ['subpath-imports', 'deep-dist-import', 'migration guide §4a'],
    ['subpath-imports', 'deep-dist-declaration', 'migration guide §4a'],
    ['subpath-imports', 'namespace-import', 'migration guide §4a'],
    ['subpath-imports', 'dynamic-import-of-root', 'migration guide §4a'],
    ['subpath-imports', 'full-vitest-root-mock', 'migration guide §4b'],
    ['subpath-imports', 'opaque-vitest-mock-factory', 'migration guide §4b'],
    ['subpath-imports', 'jest-root-mock', 'migration guide §4b'],
    ['subpath-imports', 'not-exported-in-5', 'migration guide §4a'],
    ['subpath-imports', 'removed-type', 'migration guide §5'],
    ['subpath-imports', 'ts-paths-alias', 'migration guide §4'],
    ['controlled-props', 'manual-by-rule', 'migration guide §5'],
    ['controlled-props', 'native-event', 'migration guide §5'],
    ['controlled-props', 'mock-props-escape', 'migration guide §4b'],
    ['controlled-props', 'slider-commit-payload', 'v4-to-v5-coverage.md row 30'],
    ['controlled-props', 'field-names-take-over', 'v4-to-v5-coverage.md row 35'],
    ['controlled-props', 'search-cancel-not-wired', 'v4-to-v5-coverage.md rows 80–81'],
    ['mui-class-selectors', 'unmapped-class', 'migration guide §5'],
    ['mui-class-selectors', 'removed-token', 'v4-to-v5-coverage.md rows 12–13'],
    ['t', 'output-does-not-parse', undefined],
  ])('%s %s → %s', (codemod, reason, anchor) => {
    expect(guideAnchor(codemod, reason)).toBe(anchor);
  });

  it('formatReport appends the anchor to each listed site', () => {
    const report = createReport('subpath-imports');
    report.skip('/r/a.ts', 3, 'deep-dist-import', 'vanguard/dist/index-Button.js');
    report.flag('/r/b.ts', 7, 'name-without-subpath', 'x');
    const out = formatReport(report, '/r');
    expect(out).toContain('    a.ts:3 deep-dist-import (vanguard/dist/index-Button.js) → migration guide §4a');
    expect(out).toContain('    b.ts:7 name-without-subpath (x) → migration guide §4');
  });
});
