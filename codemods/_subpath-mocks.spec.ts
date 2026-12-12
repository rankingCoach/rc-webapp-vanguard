import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createReport, formatReport, GUIDE_SECTIONS, inertMocks } from './lib/common.mjs';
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

  // W3 package 6: a full root mock was left as written here, and went inert once its imports moved to subpaths.
  it('splits a full root mock along with its imports, still without loading real exports', () => {
    const input = viImport + `
      import { Button, ButtonTypes } from 'vanguard';
      vi.mock('vanguard', () => ({ Button: vi.fn() }));
    `;
    const { output, report } = migrate(input);
    expect(output).toContain("import { Button, ButtonTypes } from '@rankingcoach/vanguard/Button';");
    expect(output).toContain("vi.mock('@rankingcoach/vanguard/Button', () => ({ Button: vi.fn() }));");
    expect(output).not.toContain("'vanguard'");
    expect(report.counts['vitest-mock-subpaths']).toBe(1);
    expect(report.skipped).toEqual([]);
  });

  it.each(['mock', 'doMock', 'unmock'])('leaves a root mock using vi.%s(import(...)) intact for review', (method) => {
    const input = viImport + `
      import { Button, ButtonTypes } from 'vanguard';
      vi.${method}(import('vanguard'), () => ({ Button: vi.fn() }));
    `;
    const { output, report } = migrate(input);
    expect(output).toBe(input);
    expect(report.counts).toEqual({});
    expect(report.skipped.map((site: { reason: string }) => site.reason)).toEqual(['vitest-root-module-promise']);
  });

  it('keeps plain vi.hoisted spy properties by reference when splitting modules', () => {
    const { output, report } = migrate(viImport + `
      import { Button, Input } from 'vanguard';
      const spies = vi.hoisted(() => ({ click: vi.fn(), change: vi.fn() }));
      vi.mock('vanguard', async (importOriginal) => ({
        ...(await importOriginal<typeof import('vanguard')>()), Button: spies.click, Input: spies.change,
      }));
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

  it('scopes an explicit Vitest importActual spread along with its factory', () => {
    const { output, report } = migrate(viImport + `
      import { Button } from '@rankingcoach/vanguard/Button';
      import { Input } from '@rankingcoach/vanguard/Input';
      vi.mock('vanguard', async () => {
        const actual = await vi.importActual<typeof import('vanguard')>('vanguard');
        return { ...actual, Button: () => 'button', Input: () => 'input' };
      });
    `);
    for (const subpath of ['Button', 'Input']) {
      const target = `'@rankingcoach/vanguard/${subpath}'`;
      expect(output).toContain(`vi.mock(${target}`);
      expect(output).toContain(`vi.importActual<typeof import(${target})>(${target})`);
    }
    expect(report.skipped).toEqual([]);
  });

  it.each([
    ['ordered-vitest-root-mock', "vi.doUnmock('vanguard');"],
    ['root-vitest-import-actual', "const root = await vi.importActual('vanguard');"],
    ['jest-root-mock', "jest.mock('vanguard', () => ({ Button: jest.fn() }));"],
    ['jest-root-mock', "const root = jest.requireActual('vanguard');"],
    ['non-top-level-vitest-root-mock', "beforeEach(() => vi.mock('vanguard', () => ({ Button: vi.fn() })));"],
  ])('reports %s where the original semantics need review', (reason, body) => {
    const input = viImport + body;
    const { output, report } = migrate(input);
    expect(output).toBe(input);
    expect(report.skipped.map((site: { reason: string }) => site.reason)).toEqual([reason]);
  });

  it.each([
    ['opaque-vitest-mock-factory', "vi.mock('vanguard', () => ({ ...makeMock() }));"],
    ['opaque-vitest-mock-factory', "vi.mock('vanguard', () => ({ Button: makeMock() }));"],
    ['unmapped-vitest-mock-exports', "vi.mock('vanguard', () => ({ Button: vi.fn(), RootOnly: () => null }));"],
    ['conflicting-vitest-mock', "vi.mock('vanguard', () => ({ Button: vi.fn() })); vi.mock('@rankingcoach/vanguard/Button', () => ({}));"],
    ['live-root-vitest-mock', "vi.mock('vanguard', async (actual) => ({ ...(await actual()), Button: vi.fn() })); const root = await import('vanguard');"],
  ])('keeps a root mock for review when reported as %s', (reason, body) => {
    const input = viImport + "import { Button } from '@rankingcoach/vanguard/Button';\n" + body;
    const { output, report } = migrate(input);
    expect(output).toBe(input);
    expect(report.skipped.map((site: { reason: string }) => site.reason)).toContain(reason);
  });

  it('leaves mocks reached only through a test setup file for manual review', () => {
    const input = viImport + "vi.mock('vanguard', async (actual) => ({ ...(await actual()), Button: vi.fn() }));";
    const { output, report } = migrate(input);
    expect(output).toBe(input);
    expect(report.skipped.map((site: { reason: string }) => site.reason)).toContain('vitest-mock-reachable-only-via-setup-or-unknown');
  });

  it.each(['partial', 'explicit actual', 'full'])('preserves the real exports permitted by a %s mock', (kind) => {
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
      fs.writeFileSync(path.join(pkg, 'button.js'), kind === 'full'
        ? "throw new Error('unexpected real module initialization');\nexport const Button = () => 'real button';"
        : "export const Button = () => 'real button'; export const label = 'real label';");
      fs.writeFileSync(path.join(pkg, 'input.js'), "export const Input = () => 'real input';");
      // The consumer is already on subpaths, as the same codemod run leaves it; for the full mock, the real Button
      // module must still not initialize.
      fs.writeFileSync(path.join(dir, 'consumer.ts'), kind === 'full' ? `
        import { Button } from '@rankingcoach/vanguard/Button';
        import { Input } from '@rankingcoach/vanguard/Input';
        export const read = () => [Button(), Input()];
      ` : `
        import { Button, label } from '@rankingcoach/vanguard/Button';
        import { Input } from '@rankingcoach/vanguard/Input';
        export const read = () => [Button(), label, Input()];
      `);
      const actual = kind === 'explicit actual'
        ? "vi.importActual<typeof import('@rankingcoach/vanguard')>('@rankingcoach/vanguard')"
        : "importOriginal<typeof import('@rankingcoach/vanguard')>()";
      const input = `
        import { expect, it, vi } from 'vitest';
        import { read } from './consumer';
        ${kind === 'full' ? `vi.mock('@rankingcoach/vanguard', () => ({
          Button: () => 'mock button', Input: () => 'mock input',
        }));` : `vi.mock('@rankingcoach/vanguard', async (${kind === 'explicit actual' ? '' : 'importOriginal'}) => {
          const actual = await ${actual};
          return { ...actual, Button: () => 'mock button', Input: () => 'mock input' };
        });`}
        it('reads the scoped mocks and retains actual exports', () => {
          expect(read()).toEqual(${kind === 'full' ? "['mock button', 'mock input']" : "['mock button', 'real label', 'mock input']"});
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

// R1 review 29 F1 (same pass): a `vi` / `jest` that a local binding shadows is not Vitest or Jest; its calls neither
// block nor join the migration of the real mocks in the file.
describe('subpath-imports: Vitest and Jest calls are resolved to their binding', () => {
  const rootMock = `
      import { Button } from 'vanguard';
      vi.mock('vanguard', async (importOriginal) => ({
        ...(await importOriginal<typeof import('vanguard')>()),
        Button: vi.fn(),
      }));
  `;
  it.each([
    ['a module-promise subpath mock', `function helper(vi: any) { vi.mock(import('vanguard/Button')); }`],
    ['a jest root mock', `import { jest } from '@jest/globals';\nfunction helper(jest: any) { jest.mock('vanguard'); }`],
    ['a subpath mock', `function helper(vi: any) { vi.mock('vanguard/Button', () => ({})); }`],
    ['an importActual of the root', `function helper() { const vi = loader; return vi.importActual('vanguard'); }`],
  ])('%s on a shadowed binding', (_, local) => {
    const { output, report } = migrate(`${viImport}${local}\n${rootMock}`);
    expect(output).not.toContain("vi.mock('vanguard',");
    expect(output).toContain("vi.mock('@rankingcoach/vanguard/Button', async (importOriginal)");
    expect(report.skipped).toEqual([]);
  });
});

// W3 (package 6): rc specs kept `vi.mock('vanguard', …)` after their components moved to subpath imports, and the mocks
// stopped intercepting anything. A factory whose keys are static is now split per subpath; anything else is listed in a
// separate, always printed section.
describe('subpath-imports: root mocks that would go inert', () => {
  it('splits a full root mock with static keys per subpath, keeping each key and its value', () => {
    const input = viImport + `
      import { Button } from '@rankingcoach/vanguard/Button';
      import { Input } from '@rankingcoach/vanguard/Input';
      vi.mock('vanguard', () => ({ Button: vi.fn(), ButtonTypes: { link: 'mock-link' }, Input: () => 'mock input' }));
    `;
    const { output, report } = migrate(input);
    expect(output).not.toContain("vi.mock('vanguard'");
    expect(output).toContain("vi.mock('@rankingcoach/vanguard/Button', () => ({ Button: vi.fn(), ButtonTypes: { link: 'mock-link' } }));");
    expect(output).toContain("vi.mock('@rankingcoach/vanguard/Input', () => ({ Input: () => 'mock input' }));");
    expect(report.counts['vitest-mock-subpaths']).toBe(2);
    expect(report.skipped).toEqual([]);
    expect(migrate(output).output).toBe(output);
  });

  it('splits vi.doMock in place, so it stays ordered before the imports it affects', () => {
    const input = viImport + `
      import { Button } from '@rankingcoach/vanguard/Button';
      import { Input } from '@rankingcoach/vanguard/Input';
      beforeEach(() => {
        vi.doMock('vanguard', async (importOriginal) => ({ ...(await importOriginal()), Button: vi.fn(), Input: vi.fn() }));
      });
    `;
    const { output, report } = migrate(input);
    expect(output).not.toContain("vi.doMock('vanguard'");
    expect(output).toContain(
      "beforeEach(() => {\n        vi.doMock('@rankingcoach/vanguard/Button', async (importOriginal) => ({ ...(await importOriginal()), Button: vi.fn() }));\n" +
        "        vi.doMock('@rankingcoach/vanguard/Input', async (importOriginal) => ({ ...(await importOriginal()), Input: vi.fn() }));\n      });",
    );
    expect(report.skipped).toEqual([]);
    expect(migrate(output).output).toBe(output);
  });

  it('lists every root mock it leaves in its own section, printed even in a quiet report', () => {
    const input = viImport + "import { Button } from '@rankingcoach/vanguard/Button';\nvi.mock('vanguard', () => ({ ...makeMock() }));\n";
    const { output, report } = migrate(input);
    expect(output).toBe(input);
    const text = formatReport(report, '/fixture', { list: false });
    expect(text.split('\n').slice(1, 3)).toEqual([
      'mocks that no longer intercept anything: 1',
      `  test.spec.ts:3 opaque-vitest-mock-factory (vanguard) → migration-guide-4-to-5.md#${GUIDE_SECTIONS.mocks}`,
    ]);
    expect(inertMocks(report)).toEqual([expect.objectContaining({ line: 3, reason: 'opaque-vitest-mock-factory' })]);
  });

  it('keeps that section out of a report with no root mock left', () => {
    const { report } = migrate("import { Button } from 'vanguard/dist/index-Button.js';\n");
    expect(formatReport(report, '/fixture')).not.toContain('mocks that no longer intercept anything');
    expect(inertMocks(report)).toEqual([]);
  });
});
