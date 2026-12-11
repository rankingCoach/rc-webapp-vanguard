import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { pickTypeScript } from './lib/common.mjs';
import { buildExportMap, loadExportMap, writeExportMap } from './subpath-imports/index.mjs';

const root = path.resolve(__dirname, '..');

describe('codemods ship without src/ and without the typescript5 dev dependency (R1 finding 5)', () => {
  it('pickTypeScript takes the first candidate with the JS compiler API (TS 7 has none) and says what to do otherwise', () => {
    const ts7 = { version: '7.0.2' };
    const ts5 = { version: '5.9.3', createSourceFile: () => null };
    const missing = () => {
      throw new Error('Cannot find module');
    };
    expect(pickTypeScript([missing, () => ts7, () => ts5])).toBe(ts5);
    expect(() => pickTypeScript([missing, () => ts7])).toThrow(/typescript@5/);
  });

  it('the export map round-trips through the JSON the build ships, and is read when src/ is absent', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codemod-map-'));
    const json = path.join(dir, 'export-map.json');
    writeExportMap(root, json);
    const fromSource = buildExportMap(root);
    const fromJson = loadExportMap(dir, json);
    expect([...fromJson.map]).toEqual([...fromSource.map]);
    expect([...fromJson.ambiguous]).toEqual([...fromSource.ambiguous]);
    expect([...fromJson.rootOnly]).toEqual([...fromSource.rootOnly]);
    expect(loadExportMap(root, path.join(dir, 'absent.json')).map.size).toBe(fromSource.map.size);
    expect(() => loadExportMap(dir, path.join(dir, 'absent.json'))).toThrow(/export-map/);
    fs.rmSync(dir, { recursive: true });
  });

  it('the vanguard-codemod bin runs when started through a symlink, as npm links bins', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codemod-bin-'));
    const bin = path.join(dir, 'vanguard-codemod');
    fs.symlinkSync(path.join(root, 'codemods/cli.mjs'), bin);
    fs.writeFileSync(path.join(dir, 'a.tsx'), "import { Button } from '@rankingcoach/vanguard';\nexport const x = Button;\n");
    const out = execFileSync(process.execPath, [bin, 'subpath-imports', path.join(dir, 'a.tsx'), '--quiet'], { encoding: 'utf8' });
    expect(out).toMatch(/statements-rewritten: 1/);
    fs.rmSync(dir, { recursive: true });
  });
});
