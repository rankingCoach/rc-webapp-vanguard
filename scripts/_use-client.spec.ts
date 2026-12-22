import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import {
  USE_CLIENT,
  chunkExportNames,
  classifyForwarders,
  forwarderNames,
  isClientKinds,
  nameStarExports,
} from './build-subpaths.mjs';

/**
 * Plan 06 §5 items 1 and 2 (fast track F1a): a forwarder that exports a component or a hook is a client boundary, so a
 * React Server Components host (Next.js App Router) can render a Vanguard component from a server component (Dineful
 * finding F8). Its first statement is `'use client';` and it has no `export *` (Next.js rejects that in a boundary).
 * No other forwarder has the directive: a server import of `./helpers`, `./config` or `./OverlayStacking` stays a
 * plain module. "Component or hook" is read from the shipped declarations (scripts/build-subpaths.mjs); the kinds recorded
 * in src/exports-meta are checked as a second, independent source.
 */
const root = process.env.VG_SUBPATHS_ROOT ?? path.resolve(__dirname, '..');
const subpaths = path.join(root, 'dist/subpaths');
const built = fs.existsSync(path.join(root, 'dist/index.js')) && fs.existsSync(subpaths);

const read = (name: string) => fs.readFileSync(path.join(subpaths, `${name}.js`), 'utf8');
const isClientFile = (name: string) => read(name).startsWith(`${USE_CLIENT}\n`);

describe('use client', () => {
  const scratchDirs: string[] = [];
  const scratch = () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-use-client-'));
    scratchDirs.push(dir);
    return dir;
  };
  afterAll(() => {
    for (const dir of scratchDirs) fs.rmSync(dir, { recursive: true, force: true });
  });

  test('chunkExportNames reads the names an emitted chunk exports', () => {
    const file = path.join(scratch(), 'chunk.js');
    fs.writeFileSync(file, 'const a = 1, b = 2;\nfunction f() {}\nexport { a as A, b, f as default };\nexport const c = 3;\n');
    expect(chunkExportNames(file)).toEqual(['A', 'b', 'default', 'c']);
    fs.writeFileSync(file, '');
    expect(chunkExportNames(file)).toEqual([]);
    fs.writeFileSync(file, "export * from './x.js';\n");
    expect(() => chunkExportNames(file)).toThrow(/export \*/);
  });

  test('nameStarExports names what `export *` re-exported, keeps named lines, refuses a name exported twice', () => {
    const dir = scratch();
    fs.writeFileSync(path.join(dir, 'a.js'), 'const x = 1, y = 2;\nexport { x as X, y as default };\n');
    fs.writeFileSync(path.join(dir, 'empty.js'), '');
    fs.writeFileSync(path.join(dir, 'b.js'), 'const z = 1;\nexport { z as X };\n');
    const forwarder = path.join(dir, 'sub', 'F.js');
    expect(
      nameStarExports(forwarder, "export * from '../a.js';\nexport { default } from '../a.js';\nexport * from '../empty.js';\n"),
    ).toBe("export { X } from '../a.js';\nexport { default } from '../a.js';\nexport {} from '../empty.js';\n");
    expect(() => nameStarExports(forwarder, "export * from '../a.js';\nexport * from '../b.js';\n")).toThrow(/X is exported/);
  });

  describe.skipIf(!built)('built forwarders', () => {
    const names: string[] = built ? forwarderNames(subpaths) : [];
    const kinds: Map<string, Map<string, string>> = built ? classifyForwarders(root, subpaths, names) : new Map();
    const kind = (forwarder: string, value: string) => kinds.get(forwarder)?.get(value);

    test('the classifier reads components, compound parts, default exports, hooks and the rest', () => {
      expect(kind('Button', 'Button')).toBe('component');
      expect(kind('Button', 'ButtonSizes')).toBe('other');
      expect(kind('Tooltip', 'Tooltip')).toBe('component'); // `{ Root, Trigger, Popup, Arrow }`
      expect(kind('common/Portal', 'default')).toBe('component'); // `export default function Portal`
      expect(kind('common/StatusPill', 'default')).toBe('component'); // `export default StatusPill`
      expect(kind('hooks', 'useMediaQuery')).toBe('hook');
      expect([...(kinds.get('helpers')?.values() ?? [])]).not.toContain('component');
      expect([...(kinds.get('OverlayStacking')?.values() ?? [])]).toEqual(['other', 'other']);
    });

    test('a forwarder starts with the directive exactly when it exports a component or a hook', () => {
      expect(names.filter((name) => !kinds.get(name)?.size)).toEqual([]);
      const wrong = names.filter((name) => isClientKinds(kinds.get(name)) !== isClientFile(name));
      expect(wrong).toEqual([]);
      expect(names.filter((name) => !isClientFile(name)).sort()).toEqual(['OverlayStacking', 'config', 'helpers']);
    });

    test('a client boundary has the directive first and only named re-exports (no `export *`)', () => {
      for (const name of names.filter(isClientFile)) {
        const [first, ...rest] = read(name).trimEnd().split('\n');
        expect(first, name).toBe(USE_CLIENT);
        for (const line of rest) expect(line, name).toMatch(/^export (\{ [^}]+ \}|\{\}) from '[^']+';$/);
      }
    });

    test('the kinds recorded in src/exports-meta agree: a recorded component or hook is exported from a boundary', () => {
      const metaDir = path.join(root, 'src/exports-meta');
      const recorded = new Map<string, string>();
      for (const file of fs.readdirSync(metaDir).filter((f) => f.endsWith('.json'))) {
        recorded.set(file.slice(0, -5), JSON.parse(fs.readFileSync(path.join(metaDir, file), 'utf8')).kind);
      }
      const wrong: string[] = [];
      let matched = 0;
      for (const name of names) {
        for (const value of kinds.get(name)?.keys() ?? []) {
          const recordedKind = recorded.get(value);
          if (recordedKind !== 'component' && recordedKind !== 'hook') continue;
          matched += 1;
          if (!isClientFile(name)) wrong.push(`${name}: ${value} is a recorded ${recordedKind}`);
        }
      }
      expect(wrong).toEqual([]);
      expect(matched).toBeGreaterThan(100);
    });
  });
});
