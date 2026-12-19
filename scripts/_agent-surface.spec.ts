import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { COLLISION_SENTENCES } from './agent-collisions.mjs';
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

  it('picks no deprecated or legacy story by default, and cuts only the play member', () => {
    const data = loadData(dataFile);
    for (const c of data.components) for (const p of pickStories(c)) expect(p.story.name, c.name).not.toMatch(/deprecat|legacy/i);
    const story = 'export const S = {\n  args: { a: 1 },\n  play: async ({ canvasElement }) => {\n    await expect(canvasElement).toBeTruthy();\n  },\n  render: () => <B />,\n};';
    expect(withoutPlay(story)).toBe('export const S = {\n  args: { a: 1 },\n  render: () => <B />,\n};');
    expect(withoutPlay('export const S = {\n  args: { a: 1 },\n  play: async () => {},\n};')).toBe('export const S = {\n  args: { a: 1 },\n};');
    expect(withoutPlay('export const S = { args: {} };')).toBe('export const S = { args: {} };');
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

  it('handles unknown methods and notifications as JSON-RPC requires', () => {
    const data = loadData(dataFile);
    expect(handleMessage(data, { jsonrpc: '2.0', method: 'notifications/cancelled' })).toBeNull();
    expect(handleMessage(data, { jsonrpc: '2.0', id: 9, method: 'nope' })).toMatchObject({ id: 9, error: { code: -32601 } });
    expect(handleMessage(data, { jsonrpc: '2.0', id: 10, method: 'initialize', params: { protocolVersion: '1999-01-01' } })?.result.protocolVersion).toBe('2025-06-18');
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
    expect(skill()).toMatch(/--dl-font-sans` to the same family/);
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
