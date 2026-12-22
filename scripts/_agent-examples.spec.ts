import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { checkSnippets, consumerProgram } from './agent-typecheck.mjs';
import { generate, tsxBlocks } from './generate-agent-docs.mjs';
import { callTool, loadData } from './vanguard-mcp.mjs';

/**
 * What a coding agent copies from the installed package must compile and render (review R-F4 findings 2-8). The
 * generator writes the agent surface into a temp directory; this spec then
 *   B1 compiles every example it ships (page examples, the skill's TSX blocks, the MCP server's default answers and
 *      minimal examples) in one strict program against the shipped declarations, the package resolved through
 *      package.json `exports`;
 *   B2 checks, on a sample of components, that the documented required props are the declaration's required props
 *      (read here with the compiler, not with the generator's prop code), and that every documented import line
 *      compiles through `exports`;
 *   B3 renders the skill's provider block (with ModalRoot, DrawerRoot and SnackbarRoot as the skill says) with
 *      renderToString on the built modules.
 */
const require = createRequire(import.meta.url);
const ts = require('typescript5');
const root = resolve(__dirname, '..');
const PKG = '@rankingcoach/vanguard';
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

let out = '';
let skill = '';
const page = (name: string) => readFileSync(join(out, 'docs', 'components', `${name}.md`), 'utf8');
const pages = () => readdirSync(join(out, 'docs', 'components')).filter((f) => f.endsWith('.md'));

beforeAll(() => {
  out = mkdtempSync(join(tmpdir(), 'vg-agent-examples-'));
  generate(join(out, 'docs'), { skillFile: join(out, 'SKILL.md') });
  skill = readFileSync(join(out, 'SKILL.md'), 'utf8');
}, 300_000);

afterAll(() => rmSync(out, { recursive: true, force: true }));

describe('B1: every shipped example compiles (strict, against the shipped declarations)', () => {
  it('page examples, skill blocks, MCP default answers and minimal examples: one program, no diagnostic', () => {
    const snippets = new Map<string, string>();
    for (const f of pages()) tsxBlocks(page(f.replace(/\.md$/, ''))).forEach((b, i) => snippets.set(`page:${f}#${i}`, b));
    tsxBlocks(skill).forEach((b, i) => snippets.set(`skill#${i}`, b));
    const data = loadData(join(out, 'docs', 'mcp', 'vanguard-mcp.json'));
    for (const c of data.components) {
      const answer = JSON.parse(callTool(data, 'get_component_examples', { componentName: c.name }).content[0].text);
      answer.stories.forEach((s: { code: string; standalone?: boolean }, i: number) => {
        expect(s.standalone, `${c.name} default answer ${i}`).not.toBe(false);
        snippets.set(`mcp:${c.name}#${i}`, s.code);
      });
      if (answer.minimalExample) snippets.set(`mcp:${c.name}#minimal`, answer.minimalExample);
    }
    expect(snippets.size).toBeGreaterThan(300);
    const failed = [...checkSnippets(snippets)].filter(([, d]) => d.length).map(([id, d]) => `${id}: ${d.map((x: { code: unknown; message: string }) => `TS${x.code} ${x.message}`).join('; ')}`);
    expect(failed).toEqual([]);
  }, 120_000);
});

describe('B2: documented props and import lines', () => {
  const requiredDocumented = (md: string) => {
    const section = md.split(/^## Props$/m)[1]?.split(/^## /m)[0] ?? '';
    return section
      .split('\n')
      .filter((l) => l.startsWith('| `'))
      .map((l) => l.split(/(?<!\\)\|/).map((c) => c.trim()))
      .filter((cells) => /^(yes|with)\b/.test(cells[3]))
      .map((cells) => cells[1].replace(/`/g, ''))
      .sort();
  };
  const importOf = (md: string) => md.match(/^- Import from its subpath \(same object\): `import \{ (\w+) \} from '([^']+)';`/m) ?? md.match(/^- Import: `import \{ (\w+) \} from '([^']+)';`/m);

  it('a sample of at least 30 components: required props on the page = required props of the declaration (every variant)', () => {
    const withProps = pages()
      .map((f) => f.replace(/\.md$/, ''))
      .filter((n) => /^## Props$/m.test(page(n)));
    const named = ['Button', 'Menu', 'Snackbar', 'DatePicker', 'RadioButton', 'Select', 'Modal', 'Tabs', 'StatusBadge', 'IconButton', 'TimePicker', 'ActionCardAction', 'Avatar', 'ToggleButton'];
    const sample = [...new Set([...named.filter((n) => withProps.includes(n)), ...withProps.filter((_, i) => i % 4 === 0)])];
    expect(sample.length).toBeGreaterThanOrEqual(30);
    // Required keys of the props type, distributed over a union: every key some variant requires.
    const source = [
      "import type { ComponentProps } from 'react';",
      'type Req<T> = T extends unknown ? { [K in keyof T]-?: {} extends Pick<T, K> ? never : K }[keyof T] : never;',
      ...sample.map((n, i) => {
        const [, name, spec] = importOf(page(n)) as RegExpMatchArray;
        return `import { ${name} as C${i} } from '${spec}';\nexport type R${i} = Req<ComponentProps<typeof C${i}>>;`;
      }),
    ].join('\n');
    const p = consumerProgram({ snippets: [['required', source]] });
    expect(p.diagnosticsOf('required')).toEqual([]);
    const sf = p.program.getSourceFile(p.files.get('required'));
    sample.forEach((n, i) => {
      const alias = sf.statements.find((st: { name?: { text: string } }) => ts.isTypeAliasDeclaration(st) && st.name?.text === `R${i}`);
      const t = p.checker.getTypeAtLocation(alias.name);
      const keys = (t.isUnion() ? t.types : t.flags & ts.TypeFlags.Never ? [] : [t]).map((x: { value: string }) => x.value).filter((k: unknown) => k !== 'key' && k !== 'ref').sort();
      expect(requiredDocumented(page(n)), n).toEqual(keys);
    });
  }, 120_000);

  it('every import line of the pages, llms.txt and the skill compiles through package.json exports', () => {
    const lines = new Set<string>();
    const texts = [...pages().map((f) => page(f.replace(/\.md$/, ''))), readFileSync(join(out, 'docs', 'llms.txt'), 'utf8'), skill];
    for (const t of texts) for (const m of t.matchAll(/import (?:type )?\{[^}]+\} from '@rankingcoach\/vanguard[^']*';/g)) lines.add(m[0]);
    expect(lines.size).toBeGreaterThan(300);
    const snippets = new Map([...lines].map((l, i) => [`import#${i} ${l}`, `${l}\nexport {};\n`]));
    const failed = [...checkSnippets(snippets)].filter(([, d]) => d.length).map(([id, d]) => `${id}: ${d[0].message}`);
    expect(failed).toEqual([]);
  }, 120_000);

  it('types are printed as a strict consumer sees them (DatePicker value handler takes null and undefined)', () => {
    // Table cells escape the pipes of a union as `\|`.
    expect(page('DatePicker')).toContain('| `onValueChange` | `ValueChangeHandler<number \\| null \\| undefined');
    expect(page('useFormStore')).toContain('previous: R \\| undefined');
  });
});

describe('B3: the skill provider block renders', () => {
  it('renderToString of its Root with ModalRoot, DrawerRoot and SnackbarRoot, from the built modules, does not throw', async () => {
    const section = skill.split('## Provider and look')[1]?.split(/\n## /)[0] ?? '';
    const block = tsxBlocks(section)[0];
    expect(block).toMatch(/<ModalRoot \/>/);
    expect(block).toMatch(/<DrawerRoot \/>/);
    expect(block).toMatch(/<SnackbarRoot \/>/);
    // The block as CommonJS, evaluated with a require that hands it the built modules package.json `exports` names
    // (import condition) for package specifiers, and React for react.
    const js = ts.transpileModule(block, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    const modules = new Map<string, unknown>();
    for (const m of js.matchAll(/require\("([^"]+)"\)/g)) {
      const spec = m[1];
      if (modules.has(spec)) continue;
      if (spec.startsWith(PKG)) {
        const target = pkg.exports[spec === PKG ? '.' : `.${spec.slice(PKG.length)}`];
        modules.set(spec, await import(pathToFileURL(join(root, typeof target === 'string' ? target : target.import)).href));
      } else modules.set(spec, await import(spec));
    }
    const exports: Record<string, unknown> = {};
    new Function('require', 'exports', js)((spec: string) => modules.get(spec), exports);
    const mod = exports as { Root: () => unknown };
    const React = await import('react');
    const { renderToString } = await import('react-dom/server');
    expect(() => renderToString(React.createElement(mod.Root as never, null, React.createElement('p', null, 'app')))).not.toThrow();
  }, 60_000);
});
