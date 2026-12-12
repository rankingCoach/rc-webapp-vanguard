import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createReport } from './lib/common.mjs';
import { createTransform } from './subpath-imports/index.mjs';

const map = { map: new Map([['Button', 'Button'], ['ButtonTypes', 'Button'], ['Input', 'Input']]), ambiguous: new Set<string>() };
const migrate = (input: string, file = '/fixture/test.spec.ts') => {
  const report = createReport('subpath-imports');
  const output = createTransform(map)(file, input, report);
  return { output, report };
};
const viImport = "import { vi } from 'vitest';\n";

describe('subpath-imports: Vitest mocks', () => {
  it('splits a partial root factory and uses each subpath as its original module', () => {
    const { output, report } = migrate(viImport + `
      import { Button, Input } from 'vanguard';
      vi.mock('vanguard', async (importOriginal) => ({
        ...(await importOriginal<typeof import('vanguard')>()),
        Button: vi.fn(),
        ButtonTypes: { link: 'mock-link' },
        Input: () => 'mock input',
      }));
    `);
    expect(output).not.toContain("vi.mock('vanguard'");
    expect(output).toContain("vi.mock('@rankingcoach/vanguard/Button', async (importOriginal)");
    expect(output).toContain("vi.mock('@rankingcoach/vanguard/Input', async (importOriginal)");
    expect(output).toContain("typeof import('@rankingcoach/vanguard/Button')");
    expect(output).toContain("typeof import('@rankingcoach/vanguard/Input')");
    expect(output.match(/ButtonTypes: \{ link: 'mock-link' \}/g)).toHaveLength(1);
    expect(report.counts['vitest-mock-subpaths']).toBe(2);
    expect(report.skipped).toEqual([]);
    expect(migrate(output).output).toBe(output);
  });

  it('retains the subpath’s other exports when moving a full root mock', () => {
    const { output } = migrate(viImport + `
      import { Button } from '@rankingcoach/vanguard/Button';
      vi.mock('vanguard', () => ({ Button: vi.fn() }));
    `);
    expect(output).toContain("vi.mock('@rankingcoach/vanguard/Button', async (importOriginal)");
    expect(output).toContain("...(await importOriginal<typeof import('@rankingcoach/vanguard/Button')>())");
    expect(output).toContain('Button: vi.fn()');
  });

  it('keeps plain vi.hoisted spy properties by reference when splitting modules', () => {
    const { output, report } = migrate(viImport + `
      import { Button, Input } from 'vanguard';
      const spies = vi.hoisted(() => ({ click: vi.fn(), change: vi.fn() }));
      vi.mock('vanguard', () => ({ Button: spies.click, Input: spies.change }));
    `);
    expect(output).toContain("typeof import('@rankingcoach/vanguard/Button')>()), Button: spies.click");
    expect(output).toContain("typeof import('@rankingcoach/vanguard/Input')>()), Input: spies.change");
    expect(report.skipped).toEqual([]);
  });

  it('keeps a type query of the original export when it stays in the same subpath', () => {
    const { output, report } = migrate(viImport + `
      import { Button, Input } from 'vanguard';
      vi.mock('vanguard', async (importOriginal) => {
        const actual = await importOriginal<typeof import('vanguard')>();
        return { ...actual, Button: (() => 'mock') as typeof actual.Button, Input: vi.fn() };
      });
    `);
    expect(output).toContain("typeof import('@rankingcoach/vanguard/Button')");
    expect(output).toContain("Button: (() => 'mock') as typeof actual.Button");
    expect(report.skipped).toEqual([]);
  });

  it.each([
    ['opaque-vitest-mock-factory', "vi.mock('vanguard', () => ({ ...makeMock() }));"],
    ['opaque-vitest-mock-factory', "vi.mock('vanguard', () => ({ Button: makeMock() }));"],
    ['unmapped-vitest-mock-exports', "vi.mock('vanguard', () => ({ Button: vi.fn(), RootOnly: () => null }));"],
    ['conflicting-vitest-mock', "vi.mock('vanguard', () => ({ Button: vi.fn() })); vi.mock('@rankingcoach/vanguard/Button', () => ({}));"],
    ['live-root-vitest-mock', "vi.mock('vanguard', () => ({ Button: vi.fn() })); const root = await import('vanguard');"],
  ])('keeps a root mock for review when reported as %s', (reason, body) => {
    const input = viImport + "import { Button } from '@rankingcoach/vanguard/Button';\n" + body;
    const { output, report } = migrate(input);
    expect(output).toBe(input);
    expect(report.skipped.map((site: { reason: string }) => site.reason)).toContain(reason);
  });

  it('leaves mocks reached only through a test setup file for manual review', () => {
    const input = viImport + "vi.mock('vanguard', () => ({ Button: vi.fn() }));";
    const { output, report } = migrate(input);
    expect(output).toBe(input);
    expect(report.skipped.map((site: { reason: string }) => site.reason)).toContain('vitest-mock-reachable-only-via-setup-or-unknown');
  });

  it.each(['partial', 'full'])('preserves actual subpath exports and observes both %s mocks through a consumer module', (kind) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vanguard-split-mocks-'));
    try {
      const fixture = path.join(dir, 'consumer.test.ts');
      const modules = path.join(dir, 'node_modules');
      const pkg = path.join(modules, '@rankingcoach', 'vanguard');
      fs.mkdirSync(pkg, { recursive: true });
      fs.symlinkSync(fs.realpathSync('node_modules/vitest'), path.join(modules, 'vitest'));
      fs.writeFileSync(path.join(pkg, 'package.json'), JSON.stringify({
        type: 'module', exports: { '.': './index.js', './Button': './button.js', './Input': './input.js' },
      }));
      fs.writeFileSync(path.join(pkg, 'index.js'), "export * from './button.js'; export * from './input.js';");
      fs.writeFileSync(path.join(pkg, 'button.js'), "export const Button = () => 'real button'; export const label = 'real label';");
      fs.writeFileSync(path.join(pkg, 'input.js'), "export const Input = () => 'real input';");
      fs.writeFileSync(path.join(dir, 'consumer.ts'), `
        import { Button, label } from '@rankingcoach/vanguard/Button';
        import { Input } from '@rankingcoach/vanguard/Input';
        export const read = () => [Button(), label, Input()];
      `);
      const input = `
        import { expect, it, vi } from 'vitest';
        import { read } from './consumer';
        ${kind === 'full' ? `vi.mock('@rankingcoach/vanguard', () => ({
          Button: () => 'mock button', Input: () => 'mock input',
        }));` : `vi.mock('@rankingcoach/vanguard', async (importOriginal) => {
          const actual = await importOriginal<typeof import('@rankingcoach/vanguard')>();
          return { ...actual, Button: () => 'mock button', Input: () => 'mock input' };
        });`}
        it('reads the scoped mocks and retains actual exports', () => {
          expect(read()).toEqual(['mock button', 'real label', 'mock input']);
        });
      `;
      fs.writeFileSync(fixture, migrate(input, fixture).output);
      const binary = path.resolve('node_modules/vitest/vitest.mjs');
      const result = spawnSync(process.execPath, [binary, 'run', path.basename(fixture), '--maxWorkers=1'], { cwd: dir, encoding: 'utf8' });
      expect(result.status, result.stdout + result.stderr).toBe(0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
