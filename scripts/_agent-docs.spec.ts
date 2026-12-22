import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { channelTokens } from './agent-host-facts.mjs';
import { exportTypes, libCheckFacts, publicIndex } from './agent-typecheck.mjs';
import { documentedExports } from './check-package-contents.mjs';
import { generate, outputDirProblem, PARTS, parseEntryExports, partsRows, scrapeSlots, staticsOfSource } from './generate-agent-docs.mjs';
import { ssrProbe } from './ssr-probe.mjs';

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

  it('mention no removed design-language token (pages, llms.txt, skill)', () => {
    const prefix = `--${'dl'}-`;
    for (const f of listFiles(fresh)) expect(readFileSync(join(fresh, f), 'utf8').includes(prefix), f).toBe(false);
    expect(readFileSync(join(skillDir, 'SKILL.md'), 'utf8').includes(prefix), 'SKILL.md').toBe(false);
  });

  it('link every page from llms.txt and every link resolves', () => {
    const llms = readFileSync(join(fresh, 'llms.txt'), 'utf8');
    const links = [...llms.matchAll(/\]\((components\/[^)]+\.md)\)/g)].map((m) => m[1]).sort();
    const pages = listFiles(join(fresh, 'components')).map((f) => `components/${f}`);
    expect(links).toEqual(pages);
  });

  it('give every value export of src/index.ts a page, and no page without an export', () => {
    const entry = join(root, 'src', 'index.ts');
    const exported = [...parseEntryExports(entry)] as string[];
    const pages = listFiles(join(fresh, 'components')).map((f) => f.replace(/\.md$/, ''));
    // The names the package gate wants a page for (scripts/check-package-contents.mjs): every value export but the
    // constants written in the entry itself.
    const required = [...documentedExports(entry)] as string[];
    expect(required.length).toBeGreaterThan(300);
    expect(required.filter((name) => !pages.includes(name)), 'exports without a page').toEqual([]);
    expect(pages.filter((name) => !exported.includes(name)), 'pages without an export').toEqual([]);
    for (const name of ['Text', 'Button', 'Input', 'Select', 'Switch', 'Form', 'Modal', 'DataTable', 'useFormStore']) {
      expect(exported, name).toContain(name);
      expect(pages, name).toContain(name);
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

describe('agent docs: the output directory, which the generator removes before it writes', () => {
  it('is never the repository, a directory that holds it, or a directory of files the generator did not write', () => {
    expect(outputDirProblem(root)).toMatch(/holds the repository/);
    expect(outputDirProblem(resolve(root, '..'))).toMatch(/holds the repository/);
    expect(outputDirProblem(resolve(root, '..', '..'))).toMatch(/holds the repository/);
    for (const dir of ['src', 'scripts']) expect(outputDirProblem(join(root, dir)), dir).toMatch(/did not write/);
    // a folder on the way down whose name starts with two dots is still on the way down
    expect(outputDirProblem(join(root, 'scripts'), join(root, 'scripts', '..inner', 'repo'))).toMatch(/holds the repository/);
    expect(outputDirProblem(join(root, 'package.json'))).toMatch(/it is a file/);
  });

  it('is a new or empty directory, or an earlier output', () => {
    const base = mkdtempSync(join(tmpdir(), 'vg-agent-out-'));
    try {
      expect(outputDirProblem(base)).toBeNull();
      expect(outputDirProblem(join(base, 'new', 'docs'))).toBeNull();
      // an output that stopped before its first file
      mkdirSync(join(base, 'components'));
      mkdirSync(join(base, 'mcp'));
      expect(outputDirProblem(base)).toBeNull();
      writeFileSync(join(base, 'notes.md'), 'mine');
      expect(outputDirProblem(base)).toMatch(/did not write/);
      writeFileSync(join(base, 'llms.txt'), 'an earlier output');
      expect(outputDirProblem(base)).toBeNull();
      expect(outputDirProblem(fresh)).toBeNull();
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });

  it('generate() refuses before it removes anything, and names the missing build instead of failing on it', () => {
    const base = mkdtempSync(join(tmpdir(), 'vg-agent-out-'));
    try {
      writeFileSync(join(base, 'notes.md'), 'mine');
      expect(() => generate(base)).toThrow(/refusing .* as the output directory/);
      expect(readFileSync(join(base, 'notes.md'), 'utf8')).toBe('mine');
      expect(() => generate(join(base, 'docs'), { distDir: join(base, 'no-build') })).toThrow(/no build in .*no-build \(index\.js is missing\): build the library first/);
      expect(existsSync(join(base, 'docs'))).toBe(false);
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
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
    // Names of the common subpaths count too (the skill names common-only entries, e.g. the server-only ones): the
    // names the strict program finds under a `common/` specifier, and a default export by its subpath's name.
    for (const [name, where] of publicIndex(exportTypes(null, { root })))
      for (const w of where as { specifier: string }[])
        if (w.specifier.includes('/common/')) exported.add(name === 'default' ? w.specifier.split('/').pop() ?? name : name);
    // React's own hooks the Forms section names (useFormStatus: the measured non-pattern; useOptimistic: the pattern)
    const notExports = new Set(['Values', 'Name', 'Mui', 'useFormStatus', 'useOptimistic']);
    for (const n of named) if (!notExports.has(n)) expect(exported.has(n), n).toBe(true);
    for (const m of skill().matchAll(/docs\/components\/([A-Za-z0-9]+)\.md/g)) {
      expect(listFiles(join(fresh, 'components')), m[1]).toContain(`${m[1]}.md`);
    }
  });
});

describe('server rendering, knobs, dark mode, modules (A1e)', () => {
  const skill = () => readFileSync(join(skillDir, 'SKILL.md'), 'utf8');
  const page = (name: string) => readFileSync(join(fresh, 'components', `${name}.md`), 'utf8');

  it('the skill names exactly the entries the probe finds rendering in a DOM but not on a server', async () => {
    const probe = await ssrProbe({ distDir: join(root, 'dist') });
    const expected: string[] = [];
    for (const [forwarder, entry] of Object.entries(probe.forwarders as Record<string, { exports: Record<string, { kind: string; render?: string; dom?: string }> }>))
      for (const [name, fact] of Object.entries(entry.exports)) if (fact.kind === 'component' && fact.render && fact.render !== 'yes' && fact.dom === 'yes') expected.push(`${forwarder}#${name}`);
    const line = skill().split('\n').find((l) => l.startsWith('Server pass:')) ?? '';
    const named = [...line.matchAll(/`(\w+)` \(`@rankingcoach\/vanguard\/([^`]+)`(, default export)?\)/g)].map((m) => `${m[2]}#${m[3] ? 'default' : m[1]}`);
    expect(named.sort()).toEqual(expected.sort());
    expect(line).toMatch(/next\/dynamic/);
    expect(line).toMatch(/ssr: false/);
    // The probe's DOM control leaves no DOM behind: a second probe in this process finds the same server.
    for (const key of ['window', 'document', 'HTMLElement', 'matchMedia', 'ResizeObserver', 'IS_REACT_ACT_ENVIRONMENT']) expect(key in globalThis, key).toBe(false);
    expect(await ssrProbe({ distDir: join(root, 'dist') })).toEqual(probe);
  }, 120_000);

  it('ships the knobs list, links it from the skill, llms.txt and the template, and lists a component\'s own knobs on its page', () => {
    const registry = JSON.parse(readFileSync(join(root, 'src', 'vanguard-config', 'knobs.registry.json'), 'utf8'));
    const vgk = registry.knobs.filter((k: { var?: unknown }) => typeof k.var === 'string' && (k.var as string).startsWith('--vgk-'));
    const knobs = readFileSync(join(fresh, 'theme', 'knobs.md'), 'utf8');
    expect(knobs).toContain(`${vgk.length} custom properties`);
    for (const k of vgk) expect(knobs, k.var).toContain(`| \`${k.var}\` |`);
    expect(skill()).toContain('docs/theme/knobs.md');
    expect(readFileSync(join(fresh, 'llms.txt'), 'utf8')).toContain('theme/knobs.md');
    expect(readFileSync(join(fresh, 'theme', 'host-theme.template.css'), 'utf8')).toContain('docs/theme/knobs.md');
    expect(page('Button')).toMatch(/\| `--vgk-button-small-height` \| `2rem` \|/);
  });

  it('says where the dark selector must sit, and counts the channel tokens from the sheet', () => {
    const channels = channelTokens(readFileSync(join(root, 'dist', 'vanguard.css'), 'utf8'), 'data-color-scheme');
    expect(skill()).toContain(`The ${channels.length} channel tokens (${channels.map((n) => `\`${n}\``).join(', ')})`);
    expect(skill()).toMatch(/With the dark class on `<html>` the mapping follows/);
    expect(skill()).toMatch(/put `color-scheme: dark` on the pane/);
  });

  it('says the entries are ES modules for import only, and where the look attribute goes for the first paint', () => {
    expect(skill()).toMatch(/throws `ERR_PACKAGE_PATH_NOT_EXPORTED`. A tool that resolves with CommonJS must use `import.meta.resolve`/);
    expect(skill()).toMatch(/failing on Node 20\.18\.0 .* working on 22\.14\.0/);
    expect(skill()).toMatch(/after hydration: its server HTML does not carry it/);
    expect(skill()).toContain('`<body data-design-language="default">`');
  });

  it('names exactly the packages the root declarations need beyond the dependencies, and the subpaths that stay clean', () => {
    const PKG = '@rankingcoach/vanguard';
    const facts = libCheckFacts({ root, specifiers: [PKG, `${PKG}/Button`] });
    const line = skill().split('\n').find((l) => l.startsWith('Type-checking library declarations')) ?? '';
    // the packages: the code spans before "A host without them", the parenthesised global names left out
    const listed = line.split(' A host without them')[0].split('does not depend on: ')[1].replace(/ \(the global [^)]*\)/g, '');
    const named = [...listed.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
    expect(named.sort()).toEqual(facts[PKG].needs.map((n: { package: string }) => n.package).sort());
    expect(line).toContain(`gets ${facts[PKG].errors} errors`);
    expect(facts[`${PKG}/Button`].needs).toEqual([]);
    expect(line).toContain(`\`${PKG}/Button\``);
  }, 120_000);

  it('acceptance repairs (A1f): pending, validation keys, radius knobs, Tabs start', () => {
    const md = skill();
    expect(md).not.toMatch(/const \{ pending \} = useFormStatus\(\)/);
    expect(md).toContain('useOptimistic(false)');
    for (const f of ['Form', 'useFormStore']) expect(page(f), f).toMatch(/- Pending: `useFormStatus\(\)\.pending` .* stays `false`/);
    expect(readFileSync(join(fresh, 'llms.txt'), 'utf8')).not.toMatch(/read pending with React's `useFormStatus\(\)`/);
    // every validator key of the shipped declaration is in the skill's table
    const dts = readFileSync(join(root, 'dist', 'types', 'helpers', 'validators', 'valid-input', 'validate-input-errors.d.ts'), 'utf8');
    const keys = [...(dts.match(/enum ErrorsKeys \{([\s\S]*?)\n\}/)?.[1] ?? '').matchAll(/=\s*"([^"\s]+)"/g)].map((m) => m[1]);
    expect(keys.length).toBeGreaterThan(0);
    for (const k of keys) expect(md, k).toContain(`| \`${k}\` |`);
    expect(md).toContain('window.TranslationsData');
    // the template's radii block names every radius knob with a literal default
    const registry = JSON.parse(readFileSync(join(root, 'src', 'vanguard-config', 'knobs.registry.json'), 'utf8'));
    const literal = registry.knobs.filter((k: { var?: string; default?: string; designLanguage?: string }) => typeof k.var === 'string' && k.var.startsWith('--vgk-') && /radius/.test(k.var) && !/var\(/.test(String(k.default ?? k.designLanguage)));
    const template = readFileSync(join(fresh, 'theme', 'host-theme.template.css'), 'utf8');
    expect(template).toContain(`${literal.length} radius knobs hold a literal`);
    for (const k of literal) expect(template, k.var).toContain(`*   ${k.var}: `);
    expect(md).toMatch(/The button's is `--vgk-button-radius`/);
    expect(page('Tabs')).toMatch(/with string `value`s no tab is selected/);
  });

  it('a type a props table names gets its declaration on the page (ButtonShape, LoadingBoolean)', () => {
    expect(page('Button')).toContain("type ButtonShape = 'default' | 'round';");
    expect(page('Switch')).toContain("type LoadingBoolean = boolean | 'loading';");
  });
});
