import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { GENERATED_MARKER } from './agent-skill.mjs';
import { hostReachingRules } from './agent-surface.mjs';
import { generate } from './generate-agent-docs.mjs';
import { linkSkills } from './vanguard-link-skills.mjs';
import { callTool, handleMessage, loadData, TOOLS } from './vanguard-mcp.mjs';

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
      'committed SKILL.md': readFileSync(join(root, 'skills', 'vanguard', 'SKILL.md'), 'utf8'),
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
  it('the skill (generated and committed), llms.txt, every page and the MCP data carry the generated marker', () => {
    for (const text of [readFileSync(skillFile, 'utf8'), readFileSync(join(root, 'skills', 'vanguard', 'SKILL.md'), 'utf8')]) {
      expect(text).toMatch(/^---\nname: vanguard\ndescription: .+\n---\n\n<!-- Generated by scripts\/generate-agent-docs\.mjs /);
    }
    expect(readFileSync(join(out, 'docs', 'llms.txt'), 'utf8')).toContain(GENERATED_MARKER);
    for (const f of listFiles(join(out, 'docs', 'components'))) {
      expect(readFileSync(join(out, 'docs', 'components', f), 'utf8').split('\n')[0], f).toContain(GENERATED_MARKER);
    }
    const data = loadData(dataFile);
    expect(data.generator).toBe('scripts/generate-agent-docs.mjs');
    expect(data.version).toBe(pkg.version);
  });

  it('the committed skill was written for this package version', () => {
    expect(readFileSync(join(root, 'skills', 'vanguard', 'SKILL.md'), 'utf8')).toContain(`from ${PKG} ${pkg.version}.`);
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
    expect(details.stories.length).toBe(details.storyCount);
    expect(Array.isArray(details.relatedComponents)).toBe(true);
    expect(details.recommendations.every((r: { id?: string }) => r.id !== 'component:button-group')).toBe(true);

    const examples = run('get_component_examples', { componentName: 'Button' });
    expect(examples.componentName).toBe('Button');
    expect(examples.stories.some((s: { code?: string }) => s.code?.startsWith('export const'))).toBe(true);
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
});

describe('vanguard link-skills', () => {
  it('copies the skill into .claude/skills/vanguard and, when .agents exists, .agents/skills/vanguard', () => {
    const host = mkdtempSync(join(tmpdir(), 'vg-host-'));
    try {
      const skillDir = join(out, 'skill');
      const plain = linkSkills({ hostRoot: host, skillDir });
      expect(plain.targets.map((t) => t.dir)).toEqual([join('.claude', 'skills', 'vanguard')]);
      mkdirSync(join(host, '.agents'));
      writeFileSync(join(host, '.claude', 'skills', 'vanguard', 'stale.md'), 'old');
      const both = linkSkills({ hostRoot: host, skillDir });
      expect(both.targets.map((t) => t.dir)).toEqual([join('.claude', 'skills', 'vanguard'), join('.agents', 'skills', 'vanguard')]);
      for (const t of both.targets) {
        expect(readdirSync(join(host, t.dir))).toEqual(['SKILL.md']);
        expect(readFileSync(join(host, t.dir, 'SKILL.md'), 'utf8')).toBe(readFileSync(skillFile, 'utf8'));
      }
      expect(both.lines.join('\n')).toMatch(/SKILL\.md/);
    } finally {
      rmSync(host, { recursive: true, force: true });
    }
  });
});

describe('stylesheet facts', () => {
  it('hostReachingRules finds bare element and html rules, not keyframes, tokens or classes', () => {
    const css =
      '@keyframes x{from{opacity:0}to{opacity:1}}:root{--a:1px}h3{margin:0}.a h3{margin:0}:where(html:has(>body[x])){font-family:y}@layer v{html{--t:1}}p,.b{color:red}';
    expect(hostReachingRules(css)).toEqual([':where(html:has(>body[x]))', 'h3', 'p']);
  });
});
