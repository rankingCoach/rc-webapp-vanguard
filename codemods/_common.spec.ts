import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createReport, runOnFiles } from './lib/common.mjs';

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
