import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { generate, PARTS, parseEntryExports, partsRows, scrapeSlots, staticsOfSource } from './generate-agent-docs.mjs';

/**
 * docs/ is build output of scripts/generate-agent-docs.mjs (gitignored, shipped in the tarball). This spec generates it
 * into temp directories and checks determinism and the content rules (llms.txt, pages and docs/mcp/). The same
 * generator writes skills/vanguard/SKILL.md (build output as well: gitignored, shipped); this spec reads the copy it
 * generates, and scripts/_agent-surface.spec.ts checks its import paths, marker and the MCP server.
 */
const root = resolve(__dirname, '..');

const listFiles = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => join(d.parentPath, d.name).slice(dir.length + 1))
    .sort();

let fresh = '';
let second = '';
let skillDir = '';
let sources: Record<string, string> = {};

beforeAll(() => {
  fresh = mkdtempSync(join(tmpdir(), 'vg-agent-docs-'));
  second = mkdtempSync(join(tmpdir(), 'vg-agent-docs-'));
  skillDir = mkdtempSync(join(tmpdir(), 'vg-agent-skill-'));
  sources = generate(fresh, { skillFile: join(skillDir, 'SKILL.md') }).sources;
  generate(second);
}, 300_000);

afterAll(() => {
  rmSync(fresh, { recursive: true, force: true });
  rmSync(second, { recursive: true, force: true });
  rmSync(skillDir, { recursive: true, force: true });
});

describe('agent docs (docs/)', () => {
  it('are deterministic (two runs are byte-identical)', () => {
    const a = listFiles(fresh);
    expect(listFiles(second)).toEqual(a);
    for (const f of a) expect(readFileSync(join(second, f), 'utf8'), f).toBe(readFileSync(join(fresh, f), 'utf8'));
  });

  it('link every page from llms.txt and every link resolves', () => {
    const llms = readFileSync(join(fresh, 'llms.txt'), 'utf8');
    const links = [...llms.matchAll(/\]\((components\/[^)]+\.md)\)/g)].map((m) => m[1]).sort();
    const pages = listFiles(join(fresh, 'components')).map((f) => `components/${f}`);
    expect(links).toEqual(pages);
  });

  it('give every PascalCase value export of src/index.ts that is a component a page', () => {
    const exported = [...parseEntryExports(join(root, 'src', 'index.ts'))] as string[];
    const pages = new Set(listFiles(join(fresh, 'components')).map((f) => f.replace(/\.md$/, '')));
    for (const name of ['Text', 'Button', 'Input', 'Select', 'Switch', 'Form', 'Modal', 'DataTable', 'useFormStore']) {
      expect(exported, name).toContain(name);
      expect(pages.has(name), name).toBe(true);
    }
  });

  it('name only slots that exist in the component source', () => {
    for (const f of listFiles(join(fresh, 'components'))) {
      const md = readFileSync(join(fresh, 'components', f), 'utf8');
      const slotLine = md.match(/^Slots: (.*)$/m);
      if (!slotLine) continue;
      const source = sources[f.replace(/\.md$/, '')];
      const real = new Set(scrapeSlots(join(root, source)).slots);
      for (const m of slotLine[1].matchAll(/data-slot="([a-z0-9-]+)"/g)) expect(real.has(m[1]), `${f}: ${m[1]}`).toBe(true);
    }
  });

  it('scrapeSlots reads data-slot in JSX and in object-key form (props objects passed to an element)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'vg-slots-'));
    try {
      const file = join(dir, 'Fixture.tsx');
      writeFileSync(
        file,
        [
          "export const A = () => <div data-slot=\"fx-root\" data-open=\"\" />;",
          "export const B = () => <div data-slot={'fx-braced'} />;",
          "const props = { type: 'button', 'data-slot': 'fx-trigger' };",
          'const other = { "data-slot": "fx-listbox", className: x };',
          "const notASlot = { 'data-slot': slotName };",
        ].join('\n'),
      );
      expect(scrapeSlots(file).slots).toEqual(['fx-braced', 'fx-listbox', 'fx-root', 'fx-trigger']);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('contain no local paths, e-mail addresses or internal hostnames; examples stay short', () => {
    for (const f of listFiles(fresh)) {
      const text = readFileSync(join(fresh, f), 'utf8');
      expect(text, f).not.toMatch(/\/Users\/|\/home\/|[A-Z]:\\/);
      expect(text, f).not.toMatch(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
      expect(text, f).not.toMatch(/\b[a-z0-9.-]*rankingcoach\.(?:com|de|net|io|local)\b/i);
      for (const block of text.matchAll(/```tsx\n([\s\S]*?)```/g)) {
        expect(block[1].split('\n').length, `${f} example`).toBeLessThanOrEqual(41);
        expect(block[1], `${f} example`).not.toMatch(/from\s+['"]\.|storybook|\bplay:|expect\(/);
      }
      expect(text, f).not.toMatch(/\bsrc\//);
    }
  });

  it('are not imported by any source file (no runtime or bundle change)', () => {
    const offenders = listFiles(join(root, 'src'))
      .filter((f) => /\.(tsx?|jsx?|s?css)$/.test(f))
      .filter((f) => /from\s+['"][^'"]*\/(docs|skills)\//.test(readFileSync(join(root, 'src', f), 'utf8')));
    expect(offenders).toEqual([]);
  });
});

describe('agent docs: what the code does (review R-F4 findings 7, 9, 14; Dineful pilot)', () => {
  const page = (name: string) => readFileSync(join(fresh, 'components', `${name}.md`), 'utf8');

  it('no page describes an MUI route the code no longer has (finding 9)', () => {
    for (const f of listFiles(join(fresh, 'components'))) expect(readFileSync(join(fresh, 'components', f), 'utf8'), f).not.toMatch(/route \(pending rebuild\)/);
    expect(page('ProgressBar')).not.toMatch(/LinearProgress/);
    const mcp = JSON.parse(readFileSync(join(fresh, 'mcp', 'vanguard-mcp.json'), 'utf8'));
    expect(JSON.stringify(mcp.components.find((c: { name: string }) => c.name === 'ProgressBar').recommendations)).not.toMatch(/LinearProgress/);
    expect(page('Snackbar')).toMatch(/ignored, with a warning in development/);
  });

  it('llms.txt does not claim the root has every export, and lists the common-only exports (finding 7)', () => {
    const llms = readFileSync(join(fresh, 'llms.txt'), 'utf8');
    expect(llms).not.toMatch(/Every public export is a named export of the root/);
    expect(llms.split('### Only under common subpaths')[1]).toMatch(/`@rankingcoach\/vanguard\/common\/Address`: [^\n]*`Address`/);
  });

  it('AGENTS.md names only .github paths that exist (finding 14)', () => {
    const agents = readFileSync(join(root, 'AGENTS.md'), 'utf8');
    const paths = [...agents.matchAll(/`(\.github\/[^`]+)`/g)].map((m) => m[1]);
    expect(paths).toContain('.github/workflows/publish.yml');
    for (const p of paths) expect(existsSync(join(root, p)), p).toBe(true);
  });

  it('enum pages list their members; a service page its API; props pages the types they name (Dineful pilot)', () => {
    expect(page('ButtonTypes')).toMatch(/^\| `muted` \| `"muted"` \|$/m);
    expect(page('IconNames').split('## Members')[1]).toMatch(/hamburgerMenu = "hamburger-menu"/);
    expect(page('snackbarService').split('## API')[1]).toMatch(/^\| `openErrorSnackbar` \| `\(message: SnackBarMessage, onClose\?: \(\) => void\): void` \|/m);
    expect(page('Tabs').split('## Types used here')[1]).toMatch(/`TabProps`/);
    expect(page('StatusBadge')).toMatch(/Typed `any` in the declarations: `StatusBadgeStatus` includes `StatusBadgeReviewStatus`/);
  });

  it('a parts-only page says what it is before the facts (Tooltip: Popover is the ready-made one)', () => {
    const md = page('Tooltip');
    expect(md.indexOf('Popover')).toBeGreaterThan(-1);
    expect(md.indexOf('Popover')).toBeLessThan(md.indexOf('- Kind:'));
  });
});

describe('agent docs: compound parts', () => {
  // The statics each component carries in code today (Object.assign / plain object in its export module).
  const EXPECTED: Record<string, string[]> = {
    Autocomplete: ['Root', 'Input', 'Listbox', 'Option'],
    Menu: ['Root', 'Trigger', 'Popup', 'Item'],
    Modal: ['Root', 'Header', 'Body', 'Footer'],
    ToggleButtonGroup: ['Root', 'Item'],
    Tooltip: ['Root', 'Trigger', 'Popup', 'Arrow'],
  };
  const page = (name: string) => readFileSync(join(fresh, 'components', `${name}.md`), 'utf8');
  const partsOf = (md: string) => {
    const section = md.split(/^## Parts$/m)[1]?.split(/^## /m)[0] ?? '';
    return [...section.matchAll(/^\| `([A-Za-z]+)\.([A-Za-z]+)` \|/gm)].map((m) => [m[1], m[2]]);
  };

  it('a Parts table on exactly the components with statics, one row per static, in code order', () => {
    const withParts = listFiles(join(fresh, 'components')).filter((f) => /^## Parts$/m.test(readFileSync(join(fresh, 'components', f), 'utf8')));
    expect(withParts).toEqual(Object.keys(EXPECTED).map((n) => `${n}.md`));
    for (const [name, parts] of Object.entries(EXPECTED)) {
      expect(partsOf(page(name)), name).toEqual(parts.map((p) => [name, p]));
      expect(staticsOfSource(readFileSync(join(root, sources[name]), 'utf8'), name), name).toEqual(parts);
    }
  });

  it('the statics parser reads Object.assign(<any id>, {…}) and a plain object, nothing else', () => {
    expect(staticsOfSource('export const M = Object.assign(Mono, { Root: R, Item });', 'M')).toEqual(['Root', 'Item']);
    expect(staticsOfSource('export const T: X = { Root: R, Popup: P } as const;', 'T')).toEqual(['Root', 'Popup']);
    expect(staticsOfSource('export const B = forwardRef(() => null);', 'B')).toBeNull();
    expect(staticsOfSource('export const S = { a: 1 };', 'S')).toBeNull();
    expect(staticsOfSource('const M = Object.assign(Mono, { Root: R });', 'M')).toBeNull();
  });

  it('drift guard: the build fails when the documented parts and the statics in code differ', () => {
    expect(() => partsRows('Menu', ['Root', 'Trigger', 'Popup', 'Item'])).not.toThrow();
    expect(() => partsRows('Menu', ['Root', 'Trigger', 'Popup', 'Item', 'List'])).toThrow(/Menu.*List/);
    expect(() => partsRows('Menu', ['Root', 'Trigger', 'Popup'])).toThrow(/Menu.*Item/);
    expect(() => partsRows('Select', ['Root', 'Value'])).toThrow(/Select/);
    expect(() => partsRows('Modal', null)).toThrow(/Modal/);
    expect(partsRows('Button', null)).toBeNull();
  });

  it('Menu lists exactly the onOpenChange reasons of MenuOpenChangeDetails, in order', () => {
    const src = readFileSync(join(root, 'src', 'core', 'Menu', 'MenuParts.tsx'), 'utf8');
    const union = src.match(/export type MenuOpenChangeReason =\s*([^;]+);/)?.[1] ?? '';
    const literals = [...union.matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect(literals.length).toBeGreaterThan(0);
    const row = page('Menu').match(/^\| `Menu\.Root` \|.*$/m)?.[0] ?? '';
    const listed = row.match(/reason: (.*?)\./)?.[1] ?? '';
    expect([...listed.matchAll(/`([^`]+)`/g)].map((m) => m[1])).toEqual(literals);
  });

  it('Tooltip (parts only) is Kind: parts and listed with the components; llms.txt explains parts', () => {
    expect(page('Tooltip')).toMatch(/^- Kind: parts$/m);
    const llms = readFileSync(join(fresh, 'llms.txt'), 'utf8');
    const components = llms.split('### Components')[1].split('### ')[0];
    expect(components).toContain('[Tooltip](components/Tooltip.md)');
    expect(llms).toMatch(/^## Compound parts$/m);
    for (const name of Object.keys(EXPECTED)) expect(llms.split('## Compound parts')[1].split(/^## /m)[0], name).toContain(name);
  });

  it('says where the WordPress bundle exports the component without its parts', () => {
    expect(page('Autocomplete')).toMatch(/^- WordPress bundle: yes \(without the parts\)$/m);
    // D21: the WordPress entry exports the Tooltip object, so its parts ship there too
    expect(page('Tooltip')).toMatch(/^- WordPress bundle: yes$/m);
    for (const name of ['Menu', 'Modal', 'ToggleButtonGroup']) expect(page(name), name).toMatch(/^- WordPress bundle: no$/m);
  });

  it('names only data-slot values that exist in src (either JSX or object-key form)', () => {
    const real = new Set<string>();
    for (const f of listFiles(join(root, 'src')).filter((x) => /\.tsx?$/.test(x) && !/\.(spec|stories)\./.test(x))) {
      const text = readFileSync(join(root, 'src', f), 'utf8');
      for (const m of text.matchAll(/['"]?data-slot['"]?\s*[=:]\s*\{?\s*['"`]([a-z0-9-]+)['"`]/g)) real.add(m[1]);
    }
    for (const name of Object.keys(EXPECTED)) {
      const section = page(name).split(/^## Parts$/m)[1].split(/^## /m)[0];
      for (const row of section.matchAll(/^\| `[A-Za-z.]+` \| (.*?) \|/gm)) {
        for (const m of row[1].matchAll(/`([a-z][a-z0-9-]*)`/g)) expect(real.has(m[1]), `${name}: ${m[1]}`).toBe(true);
      }
    }
  });

  it('every documented part names a component that has a PARTS entry', () => {
    expect(Object.keys(PARTS).sort()).toEqual(Object.keys(EXPECTED).sort());
  });
});

describe('skills/vanguard/SKILL.md', () => {
  const skill = () => readFileSync(join(skillDir, 'SKILL.md'), 'utf8');

  it('has the skill frontmatter', () => {
    expect(skill()).toMatch(/^---\nname: vanguard\ndescription: .+\n---\n/);
  });

  it('only names exports that exist and pages that exist', () => {
    const exported = parseEntryExports(join(root, 'src', 'index.ts')) as Set<string>;
    const named = new Set(
      [...skill().matchAll(/`(?:<)?([A-Z][A-Za-z0-9]+|use[A-Z][A-Za-z0-9]+|snackbarService)\b/g)].map((m) => m[1]),
    );
    const notExports = new Set(['Values', 'Name', 'Mui']);
    for (const n of named) if (!notExports.has(n)) expect(exported.has(n), n).toBe(true);
    for (const m of skill().matchAll(/docs\/components\/([A-Za-z0-9]+)\.md/g)) {
      expect(listFiles(join(fresh, 'components')), m[1]).toContain(`${m[1]}.md`);
    }
  });
});
