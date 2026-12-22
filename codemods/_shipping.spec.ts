import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { pickTypeScript } from './lib/common.mjs';
import { buildExportMap, loadExportMap, writeExportMap } from './subpath-imports/index.mjs';

const root = path.resolve(__dirname, '..');

describe('codemods ship with a compiler and without src/', () => {
  it('pickTypeScript takes the first candidate with the JS compiler API (TS 7 has none) and says what to do otherwise', () => {
    const ts7 = { version: '7.0.2' };
    const ts5 = { version: '5.9.3', createSourceFile: () => null };
    const missing = () => {
      throw new Error('Cannot find module');
    };
    expect(pickTypeScript([missing, () => ts7, () => ts5])).toBe(ts5);
    expect(() => pickTypeScript([missing, () => ts7])).toThrow(/typescript@5/);
  });

  it('runs in an installed package beside a TypeScript 7 consumer using its declared compiler dependency', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codemod-consumer-ts7-'));
    try {
      const pkg = path.join(dir, 'node_modules', '@rankingcoach', 'vanguard');
      fs.mkdirSync(path.join(pkg, 'node_modules'), { recursive: true });
      fs.cpSync(path.join(root, 'codemods'), path.join(pkg, 'codemods'), { recursive: true });
      fs.symlinkSync(fs.realpathSync(path.join(root, 'node_modules', 'typescript')), path.join(dir, 'node_modules', 'typescript'));
      if (manifest.dependencies?.typescript5) {
        fs.symlinkSync(fs.realpathSync(path.join(root, 'node_modules', 'typescript5')), path.join(pkg, 'node_modules', 'typescript5'));
      }
      const fixture = path.join(dir, 'consumer.tsx');
      fs.writeFileSync(fixture, "import { Switch } from '@rankingcoach/vanguard'; <Switch value={false} />;");
      const run = spawnSync(process.execPath, [path.join(pkg, 'codemods', 'cli.mjs'), 'controlled-props', fixture, '--quiet'], {
        cwd: dir,
        encoding: 'utf8',
      });
      expect(run.status, run.stderr).toBe(0);
      expect(run.stdout).toContain('prop Switch.value → checked: 1');
      expect(manifest.dependencies.typescript5).toMatch(/^npm:typescript@5\./);
      expect(manifest.peerDependencies.typescript).toBeUndefined();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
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

  it('runs installed subpath-imports from the shipped map with only its compiler dependency', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'codemod-installed-subpaths-'));
    try {
      const pkg = path.join(dir, 'node_modules', '@rankingcoach', 'vanguard');
      fs.mkdirSync(path.join(pkg, 'node_modules'), { recursive: true });
      fs.cpSync(path.join(root, 'codemods'), path.join(pkg, 'codemods'), { recursive: true });
      fs.cpSync(path.join(root, 'scripts'), path.join(pkg, 'scripts'), { recursive: true });
      fs.symlinkSync(fs.realpathSync(path.join(root, 'node_modules', 'typescript5')), path.join(pkg, 'node_modules', 'typescript5'));
      writeExportMap(root, path.join(pkg, 'codemods', 'export-map.json'));
      const fixture = path.join(dir, 'consumer.ts');
      fs.writeFileSync(fixture, "import { Button } from '@rankingcoach/vanguard';\nexport const example = Button;\n");
      const run = spawnSync(process.execPath, [path.join(pkg, 'codemods', 'cli.mjs'), 'subpath-imports', fixture, '--write'], {
        cwd: dir,
        encoding: 'utf8',
      });
      expect(run.status, run.stderr).toBe(0);
      expect(fs.readFileSync(fixture, 'utf8')).toContain("from '@rankingcoach/vanguard/Button'");
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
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

  it('the removed-token migration table the mui-class-selectors codemod reads is inside the package', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
    expect(manifest.files).toContain('codemods');
    expect(fs.existsSync(path.join(root, 'codemods/dl-token-migration.md'))).toBe(true);
  });
});
