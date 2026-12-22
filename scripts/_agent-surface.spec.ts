import { spawn, spawnSync } from 'node:child_process';
import { existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { COLLISION_SENTENCES } from './agent-collisions.mjs';
import { playRangeOf } from './agent-examples.mjs';
import { GENERATED_MARKER, MCP_JSON } from './agent-skill.mjs';
import { hostReachingRules } from './agent-surface.mjs';
import { layerCss } from './layer-css.mjs';
import { generate } from './generate-agent-docs.mjs';
import { linkSkills, MANIFEST_FILE } from './vanguard-link-skills.mjs';
import { callTool, EXAMPLES_DEFAULT_LIMIT, handleMessage, loadData, pickStories, TOOLS, withoutPlay } from './vanguard-mcp.mjs';

/**
 * The agent surface (plan 07, fast track F4): the generator is the one writer of llms.txt, the pages, the MCP data and
 * the skill. This spec generates all four into a temp directory and checks that every import path they name is a key
 * of package.json `exports`, that each carries the generated marker, and that the shipped MCP server answers its eight
 * tools (in process and over stdio) for a known component, hook and helper.
 */
const root = resolve(__dirname, '..');
const PKG = '@rankingcoach/vanguard';
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const exportKeys = new Set(Object.keys(pkg.exports));
const ts = createRequire(import.meta.url)('typescript5');

/** The first statement of `code` as a story: its source file, the statement and the story object it declares. */
const storyOf = (code: string) => {
  const sf = ts.createSourceFile('story.tsx', code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const statement = sf.statements[0];
  let node = statement.declarationList.declarations[0].initializer;
  while (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node)) node = node.expression;
  return { sf, statement, node };
};
const memberNames = (code: string): string[] => storyOf(code).node.properties.map((p: { name?: { text: string } }) => p.name?.text ?? '...');

let out = '';
let skillFile = '';
let dataFile = '';

const listFiles = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) => join(d.parentPath, d.name).slice(dir.length + 1))
    .sort();

/** Package specifiers a text names: import/from lines and backticked `@rankingcoach/vanguard…` (not node_modules paths). */
const specifiersIn = (text: string): string[] => {
  const found = new Set<string>();
  for (const m of text.matchAll(/(?:from|import)\s*\(?\s*['"](@rankingcoach\/vanguard[^'"]*)['"]/g)) found.add(m[1]);
  for (const m of text.matchAll(/(?<![\w/.-])(@rankingcoach\/vanguard(?:\/[A-Za-z0-9_.<>/-]*)?)/g)) found.add(m[1].replace(/[.,:;]+$/, ''));
  return [...found];
};
const keyOf = (specifier: string) => (specifier === PKG ? '.' : `.${specifier.slice(PKG.length)}`);
const resolves = (specifier: string) => {
  const key = keyOf(specifier);
  if (exportKeys.has(key)) return true;
  // a placeholder (`…/common/<Name>`, `…/<Folder>`) must stand for at least one real key with that prefix
  const placeholder = key.match(/^(.*?)<[A-Za-z]+>$/);
  return placeholder ? [...exportKeys].some((k) => k.startsWith(placeholder[1]) && k.length > placeholder[1].length) : false;
};

beforeAll(() => {
  out = mkdtempSync(join(tmpdir(), 'vg-agent-surface-'));
  skillFile = join(out, 'skill', 'SKILL.md');
  generate(join(out, 'docs'), { skillFile });
  dataFile = join(out, 'docs', 'mcp', 'vanguard-mcp.json');
}, 180_000);

afterAll(() => rmSync(out, { recursive: true, force: true }));

describe('generated agent surface: import paths', () => {
  it('every package specifier in the skill, llms.txt and the pages is a key of package.json exports', () => {
    const texts: Record<string, string> = {
      'SKILL.md': readFileSync(skillFile, 'utf8'),
      'llms.txt': readFileSync(join(out, 'docs', 'llms.txt'), 'utf8'),
      'host-theme.template.css': readFileSync(join(out, 'docs', 'theme', 'host-theme.template.css'), 'utf8'),
    };
    for (const f of listFiles(join(out, 'docs', 'components'))) texts[f] = readFileSync(join(out, 'docs', 'components', f), 'utf8');
    let checked = 0;
    for (const [file, text] of Object.entries(texts)) {
      for (const s of specifiersIn(text)) {
        checked++;
        expect(resolves(s), `${file}: ${s}`).toBe(true);
      }
    }
    expect(checked).toBeGreaterThan(300);
  });

  it('the specifier scan catches a path outside exports (self-check)', () => {
    expect(specifiersIn("import { X } from '@rankingcoach/vanguard/dist/index.js';").every(resolves)).toBe(false);
    expect(specifiersIn("import '@rankingcoach/vanguard/style.css';").every(resolves)).toBe(true);
    expect(specifiersIn('see `node_modules/@rankingcoach/vanguard/docs/llms.txt`')).toEqual([]);
  });

  it('the MCP data names only import lines whose specifier is a key of exports', () => {
    const data = loadData(dataFile);
    for (const item of [...data.components, ...data.hooks, ...data.helpers]) {
      for (const line of [item.import.root, item.import.subpathLine].filter(Boolean)) {
        for (const s of specifiersIn(line)) expect(resolves(s), `${item.name}: ${line}`).toBe(true);
      }
    }
  });

  it('no hand-written version or dependency: the skill states the package.json version and peers', () => {
    const skill = readFileSync(skillFile, 'utf8');
    expect(skill).toContain(`${PKG} ${pkg.version}`);
    for (const [name, range] of Object.entries(pkg.peerDependencies as Record<string, string>)) expect(skill, name).toContain(`\`${name}\` ${range}`);
    expect(skill).not.toMatch(/react-redux/);
    expect(skill).not.toMatch(/\/dist\/\*/);
  });
});

describe('generated agent surface: marker', () => {
  it('the skill, llms.txt, every page, the theme template and the MCP data carry the generated marker', () => {
    expect(readFileSync(skillFile, 'utf8')).toMatch(/^---\nname: vanguard\ndescription: .+\n---\n\n<!-- Generated by scripts\/generate-agent-docs\.mjs /);
    expect(readFileSync(join(out, 'docs', 'theme', 'host-theme.template.css'), 'utf8').split('\n').slice(0, 4).join('\n')).toContain(GENERATED_MARKER);
    expect(readFileSync(join(out, 'docs', 'llms.txt'), 'utf8')).toContain(GENERATED_MARKER);
    for (const f of listFiles(join(out, 'docs', 'components'))) {
      expect(readFileSync(join(out, 'docs', 'components', f), 'utf8').split('\n')[0], f).toContain(GENERATED_MARKER);
    }
    const data = loadData(dataFile);
    expect(data.generator).toBe('scripts/generate-agent-docs.mjs');
    expect(data.version).toBe(pkg.version);
  });

  it('the skill is a build output like docs/: gitignored (never tracked), shipped through package.json files', () => {
    // A tracked copy changes with every commit that changes what it describes, and a build in a clean worktree
    // (pack-local) would modify it.
    for (const file of ['skills/vanguard/SKILL.md', 'docs/llms.txt', 'docs/theme/host-theme.template.css']) {
      expect(spawnSync('git', ['check-ignore', '--no-index', '-q', file], { cwd: root }).status, file).toBe(0);
    }
    expect(pkg.files).toEqual(expect.arrayContaining(['skills', 'docs']));
    expect(readFileSync(skillFile, 'utf8')).toContain(`from ${PKG} ${pkg.version}.`);
  });
});

describe('MCP server', () => {
  const run = (name: string, args: object) => JSON.parse(callTool(loadData(dataFile), name, args).content[0].text);

  it('keeps the eight tool names', () => {
    expect(TOOLS.map((t) => t.name).sort()).toEqual(
      [
        'get_component_details',
        'get_component_examples',
        'get_helper_details',
        'get_hook_details',
        'get_related_components',
        'search_components',
        'search_helpers',
        'search_hooks',
      ].sort(),
    );
  });

  it('answers each tool for Button, useFormStore and defineVanguardConfig', () => {
    const search = run('search_components', { query: 'button' });
    expect(search.totalMatches).toBeGreaterThan(0);
    expect(search.results[0]).toMatchObject({ kind: 'component' });
    expect(search.results.map((r: { name: string }) => r.name)).toContain('Button');
    for (const key of ['name', 'kind', 'storyCount', 'matchReason', 'relevanceScore']) expect(search.results[0], key).toHaveProperty(key);

    const details = run('get_component_details', { componentName: 'Button' });
    expect(details).toMatchObject({ name: 'Button', tier: 'primitives', metadata: { category: 'core' } });
    expect(details.import.root).toBe(`import { Button } from '${PKG}';`);
    expect(details.props.map((p: { name: string }) => p.name)).toContain('htmlType');
    expect(run('get_component_details', { componentName: 'Button', full: true }).stories.length).toBe(details.storyCount);
    expect(Array.isArray(details.relatedComponents)).toBe(true);
    expect(details.recommendations.every((r: { id?: string }) => r.id !== 'component:button-group')).toBe(true);

    const examples = run('get_component_examples', { componentName: 'Button' });
    expect(examples.componentName).toBe('Button');
    // The default answer is stand-alone examples (finding 3); the story source is in the full answer.
    expect(examples.stories.length).toBeGreaterThan(0);
    for (const s of examples.stories) {
      expect(s.code, s.name).toMatch(/^import /);
      expect(s.standalone, s.name).toBeUndefined();
    }
    expect(run('get_component_examples', { componentName: 'Button', full: true }).stories.some((s: { code?: string }) => s.code?.startsWith('export const'))).toBe(true);
    const one = run('get_component_examples', { componentName: 'Button', storyName: examples.stories[0].name });
    expect(one.stories).toHaveLength(1);

    const related = run('get_related_components', { componentName: 'Button', limit: 3 });
    expect(related.component).toBe('Button');
    expect(related.related.length).toBeLessThanOrEqual(3);

    expect(run('search_hooks', { query: 'useForm' }).results.map((r: { name: string }) => r.name)).toContain('useFormStore');
    const hook = run('get_hook_details', { name: 'useFormStore' });
    expect(hook).toMatchObject({ name: 'useFormStore', kind: 'hook', signature: { name: 'useFormStore' } });
    expect(hook.signature.raw).toMatch(/useFormStore/);
    expect(hook.import.subpathLine).toBe(`import { useFormStore } from '${PKG}/hooks';`);

    expect(run('search_helpers', { query: 'defineVanguard' }).results.map((r: { name: string }) => r.name)).toContain('defineVanguardConfig');
    const helper = run('get_helper_details', { name: 'defineVanguardConfig' });
    expect(helper).toMatchObject({ name: 'defineVanguardConfig', kind: 'helper' });
    expect(helper.import.subpathLine).toBe(`import { defineVanguardConfig } from '${PKG}/config';`);

    expect(run('get_component_details', { componentName: 'NoSuchThing' })).toEqual({ error: 'Component "NoSuchThing" not found' });
    expect(() => callTool(loadData(dataFile), 'search_components', {})).toThrow();
  });

  it('answers details and examples briefly by default, completely with full (Button, Select, Modal)', () => {
    const text = (name: string, args: object) => callTool(loadData(dataFile), name, args).content[0].text;
    for (const componentName of ['Button', 'Select', 'Modal']) {
      const details = run('get_component_details', { componentName });
      const keys = Object.keys(details);
      // what an agent writes code from comes before the story list
      for (const k of ['import', 'props', 'stories']) expect(keys, `${componentName} ${k}`).toContain(k);
      for (const k of ['import', 'props']) expect(keys.indexOf(k), `${componentName} ${k}`).toBeLessThan(keys.indexOf('stories'));
      expect(details.stories.length).toBeLessThanOrEqual(EXAMPLES_DEFAULT_LIMIT);
      const all = run('get_component_details', { componentName, full: true });
      expect(all.stories.length, componentName).toBe(all.storyCount);

      const brief = run('get_component_examples', { componentName });
      expect(brief.stories.length).toBeGreaterThan(0);
      expect(brief.stories.length).toBeLessThanOrEqual(EXAMPLES_DEFAULT_LIMIT);
      expect(brief.stories.map((x: { name: string }) => x.name)).toEqual(details.stories.map((x: { name: string }) => x.name));
      expect(brief.stories.length + (brief.otherStories?.length ?? 0)).toBe(brief.storyCount);
      for (const story of brief.stories) expect(story.code, story.name).not.toMatch(/\n\s*play\s*:/);
      const full = run('get_component_examples', { componentName, full: true });
      expect(full.stories.length).toBe(full.storyCount);
      // the default answer is a small part of the complete one (measured: Button 4,405 of 98,273 characters)
      expect(text('get_component_examples', { componentName }).length).toBeLessThan(10_000);
      expect(text('get_component_examples', { componentName }).length * 5).toBeLessThan(text('get_component_examples', { componentName, full: true }).length);
    }
    const some = run('get_component_examples', { componentName: 'Button', storyName: 'button', limit: 2 });
    expect(some.stories).toHaveLength(2);
    expect(run('get_component_examples', { componentName: 'Button', limit: 1 }).stories).toHaveLength(1);
  });

  it('picks no deprecated or legacy story by default', () => {
    const data = loadData(dataFile);
    for (const c of data.components) for (const p of pickStories(c)) expect(p.story.name, c.name).not.toMatch(/deprecat|legacy/i);
  });

  it("cuts only the story object's own play member, read from the syntax tree", () => {
    const cut = (code: string) => {
      const { sf, statement, node } = storyOf(code);
      return withoutPlay(code, playRangeOf(ts, sf, statement, node));
    };
    const story = 'export const S = {\n  args: { a: 1 },\n  play: async ({ canvasElement }) => {\n    await expect(canvasElement).toBeTruthy();\n  },\n  render: () => <B />,\n};';
    expect(cut(story)).toBe('export const S = {\n  args: { a: 1 },\n  render: () => <B />,\n};');
    expect(cut('export const S = {\n  args: { a: 1 },\n  play: async () => {},\n};')).toBe('export const S = {\n  args: { a: 1 },\n};');
    expect(cut('export const S = { args: {} };')).toBe('export const S = { args: {} };');
    // a `play` inside args is an arg, not the story's interaction test
    expect(cut('export const S = {\n  args: {\n    play: true,\n  },\n  play: async () => {\n    await step();\n  },\n};')).toBe('export const S = {\n  args: {\n    play: true,\n  },\n};');
    expect(cut('export const S = {\n  args: {\n    play: true,\n  },\n};')).toBe('export const S = {\n  args: {\n    play: true,\n  },\n};');
    // quotes in a comment, in JSX text and in a template are not string starts
    expect(cut("export const S = {\n  play: async () => {\n    // the user's click, `once`\n    await click(`${a}'s`);\n  },\n  render: () => <p>Don't</p>,\n};")).toBe(
      "export const S = {\n  render: () => <p>Don't</p>,\n};",
    );
    // the other ways to write the member: shorthand, method, a call, typed and wrapped story objects
    expect(cut('export const S = {\n  args: { a: 1 },\n  play,\n};')).toBe('export const S = {\n  args: { a: 1 },\n};');
    expect(cut('export const S = {\n  async play({ canvasElement }) {\n    await step(canvasElement);\n  },\n  args: { a: 1 },\n};')).toBe('export const S = {\n  args: { a: 1 },\n};');
    expect(cut("export const S: Story = {\n  args: { a: 1 },\n  play: check('top', [1, 2]),\n} satisfies Story;")).toBe('export const S: Story = {\n  args: { a: 1 },\n} satisfies Story;');
    // on one line: the member goes with its comma, and with the comma before it when it is the last
    expect(cut('export const S = { args: { a: 1 }, play: run };')).toBe('export const S = { args: { a: 1 } };');
    expect(cut('export const S = { play: run, args: { a: 1 } };')).toBe('export const S = { args: { a: 1 } };');
    expect(cut('export const S = {\n  play: run, // checked in the browser\n  args: { a: 1 },\n};')).toBe('export const S = {\n  // checked in the browser\n  args: { a: 1 },\n};');
    // no range, or one that does not fit the source: the source as it is
    expect(withoutPlay(story, undefined)).toBe(story);
    for (const range of [[5, 5], [-1, 4], [0, story.length + 1], [1.5, 4], ['0', '4'], [3]]) expect(withoutPlay(story, range), JSON.stringify(range)).toBe(story);
  });

  it('the data names the play member of every story that has one, and the brief answer leaves exactly that member out', () => {
    const data = loadData(dataFile);
    let withPlay = 0;
    let served = 0;
    for (const c of data.components) {
      for (const st of c.stories ?? []) {
        if (!st.code) {
          expect(st.playRange, `${c.name}/${st.name}`).toBeUndefined();
          continue;
        }
        const members = memberNames(st.code);
        expect(Boolean(st.playRange), `${c.name}/${st.name}`).toBe(members.includes('play'));
        if (!st.playRange) continue;
        withPlay++;
        const [start, end] = st.playRange;
        expect(st.code.slice(start, end), `${c.name}/${st.name}`).toMatch(/^[\s,]*(?:async\s+)?['"]?play\b/);
        const brief = withoutPlay(st.code, st.playRange);
        expect(storyOf(brief).sf.parseDiagnostics.length, `${c.name}/${st.name}`).toBe(storyOf(st.code).sf.parseDiagnostics.length);
        expect(memberNames(brief), `${c.name}/${st.name}`).toEqual(members.filter((m) => m !== 'play'));
        if (st.example) continue;
        // a story without a stand-alone example is answered with its source, without the interaction test
        const answer = JSON.parse(callTool(data, 'get_component_examples', { componentName: c.name, storyName: st.id }).content[0].text);
        const mine = answer.stories.find((x: { name: string }) => x.name === st.name);
        expect(mine, `${c.name}/${st.name}`).toMatchObject({ code: brief, standalone: false });
        served++;
      }
    }
    expect(withPlay).toBeGreaterThan(1000);
    expect(served).toBeGreaterThan(300);
  });

  it('ranks related components by the score before its cap, and reads a limit below one as one', () => {
    const component = (name: string, tags: string[], keywords: string[] = []) => ({ name, summary: `${name} summary`, tags, keywords });
    const data = {
      components: [
        component('Ref', ['a', 'b', 'c', 'd'], ['k']),
        component('Alpha', ['a', 'b']), // 10: the cap
        component('Beta', ['a', 'b', 'c']), // 15
        component('Gamma', ['a', 'b', 'c', 'd'], ['k']), // 23
        component('Delta', ['a']), // 5
      ],
      hooks: [],
      helpers: [],
    };
    const related = (args: object) => JSON.parse(callTool(data, 'get_related_components', { componentName: 'Ref', ...args }).content[0].text).related;
    expect(related({}).map((r: { name: string }) => r.name)).toEqual(['Gamma', 'Beta', 'Alpha', 'Delta']);
    expect(related({}).map((r: { similarityScore: number }) => r.similarityScore)).toEqual([1, 1, 1, 0.5]);
    expect(related({ limit: 2 }).map((r: { name: string }) => r.name)).toEqual(['Gamma', 'Beta']);
    // the result keeps its shape: the score it is sorted by is not part of it
    expect(Object.keys(related({})[0]).sort()).toEqual(['name', 'relationshipReason', 'similarityScore', 'summary']);
    // similar: shared keywords only; same-tags: shared tags only; all: both
    expect(related({ relationshipType: 'similar' })).toEqual([{ name: 'Gamma', summary: 'Gamma summary', relationshipReason: 'Shares 1 keywords: k', similarityScore: 0.3 }]);
    expect(related({ relationshipType: 'same-tags' }).map((r: { name: string; relationshipReason: string }) => [r.name, r.relationshipReason])).toEqual([
      ['Gamma', 'Shares 4 tags: a, b, c, d'],
      ['Beta', 'Shares 3 tags: a, b, c'],
      ['Alpha', 'Shares 2 tags: a, b'],
      ['Delta', 'Shares 1 tags: a'],
    ]);
    for (const limit of [0, -1, 0.5]) {
      expect(related({ limit }).map((r: { name: string }) => r.name), `limit ${limit}`).toEqual(['Gamma']);
      const search = JSON.parse(callTool(loadData(dataFile), 'search_components', { query: 'button', limit }).content[0].text);
      expect(search.results, `limit ${limit}`).toHaveLength(1);
      expect(JSON.parse(callTool(loadData(dataFile), 'get_component_examples', { componentName: 'Button', limit }).content[0].text).stories, `limit ${limit}`).toHaveLength(1);
    }
  });

  it('speaks MCP over stdio through `vanguard mcp`', async () => {
    const child = spawn(process.execPath, [join(root, 'scripts', 'vanguard-cli.js'), 'mcp', '--data', dataFile], { stdio: ['pipe', 'pipe', 'pipe'] });
    const lines: string[] = [];
    let buffer = '';
    child.stdout.on('data', (chunk) => {
      buffer += chunk;
      const parts = buffer.split('\n');
      buffer = parts.pop() ?? '';
      lines.push(...parts.filter(Boolean));
    });
    const send = (msg: object) => child.stdin.write(`${JSON.stringify(msg)}\n`);
    send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'spec', version: '0' } } });
    send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    send({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'get_hook_details', arguments: { name: 'useMediaQuery' } } });
    child.stdin.end();
    const code = await new Promise<number | null>((done) => child.on('close', done));
    expect(code).toBe(0);
    const replies = lines.map((l) => JSON.parse(l));
    expect(replies.map((r) => r.id)).toEqual([1, 2, 3]);
    expect(replies[0].result.serverInfo).toEqual({ name: 'vanguard-mcp', version: pkg.version });
    expect(replies[1].result.tools).toHaveLength(8);
    expect(JSON.parse(replies[2].result.content[0].text).name).toBe('useMediaQuery');
  }, 30_000);

  it('starts when its file is run through a linked path (a package manager links the package)', () => {
    const base = mkdtempSync(join(tmpdir(), 'vg-linked-'));
    try {
      symlinkSync(__dirname, join(base, 'scripts'), 'dir');
      const mcp = spawnSync(process.execPath, [join(base, 'scripts', 'vanguard-mcp.mjs'), '--data', dataFile], { encoding: 'utf8', input: '{"jsonrpc":"2.0","id":1,"method":"ping"}\n' });
      expect(mcp.status).toBe(0);
      expect(mcp.stdout.trim()).toBe('{"jsonrpc":"2.0","id":1,"result":{}}');
      const link = spawnSync(process.execPath, [join(base, 'scripts', 'vanguard-link-skills.mjs'), '--help'], { encoding: 'utf8', cwd: base });
      expect(link.status).toBe(0);
      expect(link.stdout).toMatch(/^Usage: vanguard link-skills /);
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  }, 30_000);

  it('handles unknown methods and notifications as JSON-RPC requires', () => {
    const data = loadData(dataFile);
    expect(handleMessage(data, { jsonrpc: '2.0', method: 'notifications/cancelled' })).toBeNull();
    expect(handleMessage(data, { jsonrpc: '2.0', id: 9, method: 'nope' })).toMatchObject({ id: 9, error: { code: -32601 } });
    expect(handleMessage(data, { jsonrpc: '2.0', id: 10, method: 'initialize', params: { protocolVersion: '1999-01-01' } })?.result.protocolVersion).toBe('2025-06-18');
  });

  it('answers an initialize without a protocol version, or with malformed params, with -32602 and the request id', () => {
    const data = loadData(dataFile);
    const init = (params: unknown) => handleMessage(data, { jsonrpc: '2.0', id: 11, method: 'initialize', ...(params === undefined ? {} : { params }) });
    for (const params of [undefined, [], {}, { protocolVersion: 7 }, { protocolVersion: '2025-06-18', capabilities: 'all' }, { protocolVersion: '2025-06-18', clientInfo: [] }]) {
      expect(init(params), JSON.stringify(params)).toMatchObject({ id: 11, error: { code: -32602 } });
    }
    expect(init({ protocolVersion: '2025-06-18' })).toMatchObject({ id: 11, result: { protocolVersion: '2025-06-18' } });
    expect(init({ protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'spec', version: '0' } })).toMatchObject({ id: 11, result: { protocolVersion: '2025-06-18' } });
  });

  it('answers invalid requests with -32600 and id null; ids are strings or numbers; an unknown method with an id gets -32601', () => {
    const data = loadData(dataFile);
    const invalid = { jsonrpc: '2.0', id: null, error: { code: -32600 } };
    for (const msg of [{}, null, [], 7, 'ping', { jsonrpc: '2.0', id: true, method: 'ping' }, { jsonrpc: '2.0', id: { a: 1 }, method: 'ping' }, { jsonrpc: '2.0', id: null, method: 'ping' }, { id: 3, method: 'ping' }]) {
      expect(handleMessage(data, msg), JSON.stringify(msg)).toMatchObject(invalid);
    }
    expect(handleMessage(data, { jsonrpc: '2.0', id: 4, method: 'ping', params: 'x' })).toMatchObject({ id: null, error: { code: -32600 } });
    expect(handleMessage(data, { jsonrpc: '2.0', id: 5, method: 'notifications/foo' })).toMatchObject({ id: 5, error: { code: -32601 } });
    expect(handleMessage(data, { jsonrpc: '2.0', id: 'x', method: 'ping' })).toEqual({ jsonrpc: '2.0', id: 'x', result: {} });
    expect(handleMessage(data, { jsonrpc: '2.0', method: 'nope' })).toBeNull();
  });

  it('over stdio: an empty batch, null and a parse error each get one error with id null', async () => {
    const child = spawn(process.execPath, [join(__dirname, 'vanguard-mcp.mjs'), '--data', dataFile], { stdio: ['pipe', 'pipe', 'ignore'] });
    let text = '';
    child.stdout.on('data', (b) => (text += b));
    child.stdin.write('[]\nnull\n{oops\n[{"jsonrpc":"2.0","id":1,"method":"ping"},{"jsonrpc":"2.0","method":"notifications/x"},5]\n');
    child.stdin.end();
    await new Promise((done) => child.on('close', done));
    const replies = text.trim().split('\n').map((l) => JSON.parse(l));
    expect(replies[0]).toMatchObject({ id: null, error: { code: -32600 } });
    expect(replies[1]).toMatchObject({ id: null, error: { code: -32600 } });
    expect(replies[2]).toMatchObject({ id: null, error: { code: -32700 } });
    expect(replies[3]).toEqual([{ jsonrpc: '2.0', id: 1, result: {} }, expect.objectContaining({ id: null, error: expect.objectContaining({ code: -32600 }) })]);
  }, 30_000);
});

describe('vanguard link-skills', () => {
  const skillDir = () => join(out, 'skill');

  it('copies the skill into .claude/skills/vanguard and, when .agents exists, .agents/skills/vanguard; leaves unrelated files', () => {
    const host = mkdtempSync(join(tmpdir(), 'vg-host-'));
    try {
      const plain = linkSkills({ hostRoot: host, skillDir: skillDir() });
      expect(plain.targets.map((t) => t.dir)).toEqual([join('.claude', 'skills', 'vanguard')]);
      mkdirSync(join(host, '.agents'));
      writeFileSync(join(host, '.claude', 'skills', 'vanguard', 'personal.md'), 'mine');
      const both = linkSkills({ hostRoot: host, skillDir: skillDir() });
      expect(both.targets.map((t) => t.dir)).toEqual([join('.claude', 'skills', 'vanguard'), join('.agents', 'skills', 'vanguard')]);
      for (const t of both.targets) {
        expect(readFileSync(join(host, t.dir, 'SKILL.md'), 'utf8')).toBe(readFileSync(skillFile, 'utf8'));
        expect(JSON.parse(readFileSync(join(host, t.dir, MANIFEST_FILE), 'utf8')).files).toEqual(['SKILL.md']);
      }
      expect(readFileSync(join(host, '.claude', 'skills', 'vanguard', 'personal.md'), 'utf8')).toBe('mine');
      expect(both.lines.join('\n')).toMatch(/SKILL\.md/);
    } finally {
      rmSync(host, { recursive: true, force: true });
    }
  });

  it('removes only files an earlier run recorded and the package no longer ships', () => {
    const host = mkdtempSync(join(tmpdir(), 'vg-host-'));
    try {
      const dir = join(host, '.claude', 'skills', 'vanguard');
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'old-reference.md'), 'shipped by an older version');
      writeFileSync(join(dir, 'personal.md'), 'mine');
      writeFileSync(join(dir, MANIFEST_FILE), JSON.stringify({ files: ['SKILL.md', 'old-reference.md', '../outside.md'] }));
      writeFileSync(join(host, '.claude', 'skills', 'outside.md'), 'not in the skill directory');
      const r = linkSkills({ hostRoot: host, skillDir: skillDir() });
      expect(r.targets[0].removed).toEqual(['old-reference.md']);
      expect(readdirSync(dir).sort()).toEqual([MANIFEST_FILE, 'SKILL.md', 'personal.md'].sort());
      expect(existsSync(join(host, '.claude', 'skills', 'outside.md'))).toBe(true);
    } finally {
      rmSync(host, { recursive: true, force: true });
    }
  });

  it('does not follow a linked sub-directory to remove a recorded file', () => {
    const base = mkdtempSync(join(tmpdir(), 'vg-link-'));
    try {
      const host = join(base, 'host');
      const elsewhere = join(base, 'elsewhere');
      const dir = join(host, '.claude', 'skills', 'vanguard');
      mkdirSync(join(dir, 'real'), { recursive: true });
      mkdirSync(elsewhere);
      writeFileSync(join(elsewhere, 'victim.md'), 'not written by link-skills');
      writeFileSync(join(dir, 'real', 'old.md'), 'shipped by an older version');
      symlinkSync(elsewhere, join(dir, 'sub'), 'dir');
      writeFileSync(join(dir, MANIFEST_FILE), JSON.stringify({ files: ['SKILL.md', 'sub/victim.md', 'real/old.md'] }));
      const r = linkSkills({ hostRoot: host, skillDir: skillDir() });
      expect(r.targets[0].removed).toEqual([join('real', 'old.md')]);
      expect(readFileSync(join(elsewhere, 'victim.md'), 'utf8')).toBe('not written by link-skills');
      expect(existsSync(join(dir, 'real', 'old.md'))).toBe(false);
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });

  it('puts new files in place: a hard link elsewhere keeps its content', () => {
    const base = mkdtempSync(join(tmpdir(), 'vg-link-'));
    try {
      const host = join(base, 'host');
      const dir = join(host, '.claude', 'skills', 'vanguard');
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(base, 'elsewhere.md'), 'not written by link-skills');
      writeFileSync(join(base, 'elsewhere.json'), '{"files":[]}');
      linkSync(join(base, 'elsewhere.md'), join(dir, 'SKILL.md'));
      linkSync(join(base, 'elsewhere.json'), join(dir, MANIFEST_FILE));
      linkSkills({ hostRoot: host, skillDir: skillDir() });
      expect(readFileSync(join(base, 'elsewhere.md'), 'utf8')).toBe('not written by link-skills');
      expect(readFileSync(join(base, 'elsewhere.json'), 'utf8')).toBe('{"files":[]}');
      expect(readFileSync(join(dir, 'SKILL.md'), 'utf8')).toBe(readFileSync(skillFile, 'utf8'));
      expect(statSync(join(dir, 'SKILL.md')).nlink).toBe(1);
      expect(readdirSync(dir).sort()).toEqual([MANIFEST_FILE, 'SKILL.md'].sort());
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });

  it('never removes a file it has just written, however an earlier manifest spells it', () => {
    for (const spelling of ['./SKILL.md', 'SKILL.md', 'skill.md', '.\\SKILL.md', 'sub/../SKILL.md']) {
      const host = mkdtempSync(join(tmpdir(), 'vg-host-'));
      try {
        const dir = join(host, '.claude', 'skills', 'vanguard');
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, MANIFEST_FILE), JSON.stringify({ files: [spelling, './old/../old-reference.md'] }));
        writeFileSync(join(dir, 'old-reference.md'), 'shipped by an older version');
        const r = linkSkills({ hostRoot: host, skillDir: skillDir() });
        expect(r.targets[0].removed, spelling).toEqual(['old-reference.md']);
        expect(readFileSync(join(dir, 'SKILL.md'), 'utf8'), spelling).toBe(readFileSync(skillFile, 'utf8'));
        expect(JSON.parse(readFileSync(join(dir, MANIFEST_FILE), 'utf8')).files, spelling).toEqual(['SKILL.md']);
      } finally {
        rmSync(host, { recursive: true, force: true });
      }
    }
  });

  it('names a file it replaces that no earlier run wrote, also in a dry run', () => {
    const host = mkdtempSync(join(tmpdir(), 'vg-host-'));
    try {
      const dir = join(host, '.claude', 'skills', 'vanguard');
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'SKILL.md'), 'written by hand');
      expect(linkSkills({ hostRoot: host, skillDir: skillDir(), dryRun: true }).targets[0].replaced).toEqual(['SKILL.md']);
      expect(readFileSync(join(dir, 'SKILL.md'), 'utf8')).toBe('written by hand');
      expect(linkSkills({ hostRoot: host, skillDir: skillDir() }).targets[0].replaced).toEqual(['SKILL.md']);
      expect(readFileSync(join(dir, 'SKILL.md'), 'utf8')).toBe(readFileSync(skillFile, 'utf8'));
      // its own file from the run before, and an unchanged copy, are not named
      expect(linkSkills({ hostRoot: host, skillDir: skillDir() }).targets[0].replaced).toEqual([]);
      rmSync(join(dir, MANIFEST_FILE));
      expect(linkSkills({ hostRoot: host, skillDir: skillDir() }).targets[0].replaced).toEqual([]);
    } finally {
      rmSync(host, { recursive: true, force: true });
    }
  });

  it('writes nothing for --help, an unknown argument or --dir without a directory', () => {
    const host = mkdtempSync(join(tmpdir(), 'vg-host-'));
    try {
      const cli = (...args: string[]) => spawnSync(process.execPath, [join(__dirname, 'vanguard-link-skills.mjs'), ...args], { encoding: 'utf8', cwd: host });
      for (const flag of ['--help', '-h']) {
        const help = cli(flag);
        expect(help.status, flag).toBe(0);
        expect(help.stdout, flag).toMatch(/^Usage: vanguard link-skills /);
      }
      const mistyped = cli('--dryrun');
      expect(mistyped.status).toBe(1);
      expect(mistyped.stderr).toMatch(/unknown argument --dryrun/);
      for (const args of [['--dir'], ['--dir', '--dry-run']]) {
        const noDir = cli(...args);
        expect(noDir.status, args.join(' ')).toBe(1);
        expect(noDir.stderr, args.join(' ')).toMatch(/--dir needs a directory/);
      }
      expect(readdirSync(host)).toEqual([]);
    } finally {
      rmSync(host, { recursive: true, force: true });
    }
  });

  it('refuses a destination that resolves outside the host root, and writes nothing', () => {
    const base = mkdtempSync(join(tmpdir(), 'vg-link-'));
    try {
      const host = join(base, 'host');
      const sibling = join(base, 'sibling');
      mkdirSync(join(sibling, 'skills', 'vanguard'), { recursive: true });
      mkdirSync(host);
      writeFileSync(join(sibling, 'skills', 'vanguard', 'personal.md'), 'mine');
      symlinkSync(sibling, join(host, '.claude'));
      expect(() => linkSkills({ hostRoot: host, skillDir: skillDir() })).toThrow(/outside the host root/);
      expect(readdirSync(join(sibling, 'skills', 'vanguard'))).toEqual(['personal.md']);
      const cli = spawnSync(process.execPath, [join(__dirname, 'vanguard-link-skills.mjs'), '--dir', host], { encoding: 'utf8' });
      expect(cli.status).toBe(1);
      // The CLI copies the repository's own skill: a build output, so an unbuilt checkout stops earlier (build first).
      expect(cli.stderr).toMatch(existsSync(join(root, 'skills', 'vanguard', 'SKILL.md')) ? /outside the host root/ : /build/);
      expect(readdirSync(join(sibling, 'skills', 'vanguard'))).toEqual(['personal.md']);
    } finally {
      rmSync(base, { recursive: true, force: true });
    }
  });
});

describe('stories the MCP server offers (review R-F4 finding 11)', () => {
  it('every listed story has its source or a stand-alone example; full gives source for each', () => {
    const data = loadData(dataFile);
    for (const c of data.components) {
      for (const st of c.stories ?? []) expect(Boolean(st.code || st.example), `${c.name}/${st.name}`).toBe(true);
      const full = JSON.parse(callTool(data, 'get_component_examples', { componentName: c.name, full: true }).content[0].text);
      for (const st of full.stories) expect(st.code, `${c.name}/${st.name} full`).toBeTruthy();
    }
  });

  it('accepts story as an alias of storyName, and the skill names the real argument', () => {
    const data = loadData(dataFile);
    const story = data.components.find((c: { name: string }) => c.name === 'Button').stories[0].name;
    const viaAlias = callTool(data, 'get_component_examples', { componentName: 'Button', story }).content[0].text;
    expect(viaAlias).toBe(callTool(data, 'get_component_examples', { componentName: 'Button', storyName: story }).content[0].text);
    expect(JSON.parse(viaAlias).stories[0].name).toBe(story);
    expect(readFileSync(skillFile, 'utf8')).toMatch(/`get_component_examples` takes `storyName`/);
  });
});

describe('collision lists (review R-F1 findings 1 and 2)', () => {
  const file = () => readFileSync(join(out, 'docs', 'theme', 'host-collisions.md'), 'utf8');

  it('lists the bare class names, the other unanchored class names and the root custom properties of the built sheet', () => {
    const text = file();
    const bare = text.split(/^## Bare class names/m)[1].split(/^## /m)[0];
    expect(bare).toMatch(/^- `\.rating` /m);
    expect(text.split(/^## Custom properties declared on the root/m)[1]).toMatch(/^- `--shadow-small`$/m);
    expect(text).toContain(GENERATED_MARKER);
  });

  it('the skill names the file and says what a collision does; the template names it too', () => {
    const skill = readFileSync(skillFile, 'utf8');
    expect(skill).toContain(`node_modules/${PKG}/docs/theme/host-collisions.md`);
    for (const sentence of COLLISION_SENTENCES) expect(skill).toContain(sentence);
    expect(readFileSync(join(out, 'docs', 'theme', 'host-theme.template.css'), 'utf8').split('*/')[0]).toContain('docs/theme/host-collisions.md');
  });
});

describe('skill sections from the build', () => {
  const skill = () => readFileSync(skillFile, 'utf8');

  it('mounts ModalRoot inside ModalProvider, and DrawerRoot and SnackbarRoot (review R-F4 finding 2)', () => {
    const section = skill().split('## Provider and look')[1].split('\n## ')[0];
    expect(section).toMatch(/<ModalProvider>[\s\S]*<ModalRoot \/>[\s\S]*<\/ModalProvider>/);
    expect(section).toMatch(/<DrawerRoot \/>/);
    expect(section).toMatch(/<SnackbarRoot \/>/);
    expect(skill()).not.toMatch(/mount `ModalRoot` once near the app root/);
  });

  it('does not claim the root exports everything; names the common-only exports (review R-F4 finding 7)', () => {
    expect(skill()).not.toMatch(/every public export/i);
    expect(skill()).toMatch(/names exist only under `@rankingcoach\/vanguard\/common\/<Name>`/);
  });

  it('says the layered sheet leaves the host font, and that functions of use-client entries are client references (review R-F1)', () => {
    expect(skill()).toMatch(/inherits the host's font/);
    expect(skill()).toMatch(/--vgk-role-font-sans` to the same family/);
    expect(skill()).toMatch(/a server component receives a client reference, not the function/);
  });

  it('names the host theme template where the package ships it', () => {
    expect(skill()).toContain(`node_modules/${PKG}/docs/theme/host-theme.template.css`);
    expect(existsSync(join(out, 'docs', 'theme', 'host-theme.template.css'))).toBe(true);
  });

  it('gives the .mcp.json a host writes; its command starts the shipped CLI', () => {
    const block = skill().match(/```json\n([\s\S]*?)\n```/)?.[1];
    expect(block).toBe(MCP_JSON);
    const server = JSON.parse(block as string).mcpServers.vanguard;
    expect(server.command).toBe('node');
    expect(server.args[0]).toBe(`node_modules/${PKG}/${pkg.bin.vanguard.replace(/^\.\//, '')}`);
    expect(server.args[1]).toBe('mcp');
  });

  it('says what a server component can do with the use-client entries (enum by value, parts in a client file)', () => {
    const next = skill().split('## Next.js (App Router)')[1]?.split('\n## ')[0] ?? '';
    expect(next).toContain("'use client'");
    const example = next.match(/import \{ (\w+), type (\w+) \} from '([^']+)';[\s\S]*?<\1 (\w+)=\{'([^']+)' as \2\}>/);
    expect(example, 'enum-by-value example').not.toBeNull();
    const [, component, enumName, specifier, , value] = example as RegExpMatchArray;
    expect(exportKeys.has(keyOf(specifier))).toBe(true);
    // the value is the enum's own value in the source the build documents
    const data = loadData(dataFile);
    expect(data.components.some((c: { name: string }) => c.name === component)).toBe(true);
    expect(data.helpers.some((h: { name: string }) => h.name === enumName)).toBe(true);
    expect(value.length).toBeGreaterThan(0);
    expect(next).toMatch(/compound parts/);
    expect(next).toMatch(/Event handlers cannot be passed/);
  });
});

describe('stylesheet facts', () => {
  it('hostReachingRules finds bare element and html rules, not keyframes, tokens or classes', () => {
    const css =
      '@keyframes x{from{opacity:0}to{opacity:1}}:root{--a:1px}h3{margin:0}.a h3{margin:0}:where(html:has(>body[x])){font-family:y}@layer v{html{--t:1}}p,.b{color:red}';
    expect(hostReachingRules(css)).toEqual([':where(html:has(>body[x]))', 'h3', 'p']);
  });

  it('the skill and the layered sheet agree: the rules that reach host markup are the ones style.layered.css leaves out', () => {
    const sheet = join(root, 'dist', 'vanguard.css');
    expect(existsSync(sheet), 'dist/vanguard.css (pnpm run build-lib)').toBe(true);
    const css = readFileSync(sheet, 'utf8');
    const leftOut = [...new Set(layerCss(css).report.leftOut.map((r: { selector: string }) => r.selector))].sort();
    expect(hostReachingRules(css)).toEqual(leftOut);
  });
});
