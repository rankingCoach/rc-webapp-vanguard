import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseEntryExports } from './generate-agent-docs.mjs';
import { docsInputsProblem, documentedExports, missingDerivedNoticeLines, missingPackageEntries } from './check-package-contents.mjs';
import { inputsRecord, INPUTS_FILE, staleBuildProblem } from './agent-inputs.mjs';

const AGENT_SURFACE = [
  'package/scripts/vanguard-cli.js',
  'package/docs/mcp/vanguard-mcp.json',
  'package/docs/theme/host-theme.template.css',
  'package/docs/theme/host-collisions.md',
  'package/docs/theme/knobs.md',
  'package/docs/agent-surface.inputs.json',
  'package/scripts/vanguard-mcp.mjs',
  'package/scripts/vanguard-link-skills.mjs',
  'package/scripts/agent-surface.mjs',
  'package/scripts/look-tokens.mjs',
  'package/scripts/agent-skill.mjs',
  'package/scripts/agent-mcp-data.mjs',
  'package/scripts/agent-theme.mjs',
  'package/scripts/agent-typecheck.mjs',
  'package/scripts/agent-examples.mjs',
  'package/scripts/agent-inputs.mjs',
  'package/scripts/agent-collisions.mjs',
  'package/scripts/agent-knobs.mjs',
  'package/scripts/agent-host-facts.mjs',
];

const complete = (names: string[]) => [
  'package/package.json',
  'package/docs/llms.txt',
  'package/skills/vanguard/SKILL.md',
  ...AGENT_SURFACE,
  ...names.map((n) => `package/docs/components/${n}.md`),
];

describe('package contents gate (agent docs, Track 2)', () => {
  it('passes a tarball with llms.txt, the skill and one page per value export', () => {
    expect(missingPackageEntries(complete(['Button', 'Text']), ['Button', 'Text'])).toEqual([]);
  });

  it('names every missing entry', () => {
    const entries = complete(['Button']).filter((e) => !e.endsWith('llms.txt') && !e.endsWith('SKILL.md'));
    expect(missingPackageEntries(entries, ['Button', 'Text'])).toEqual([
      'package/docs/llms.txt',
      'package/skills/vanguard/SKILL.md',
      'package/docs/components/Text.md',
    ]);
  });

  it('requires the MCP server and data, link-skills, the generator modules and the theme template (fast track F4)', () => {
    for (const entry of AGENT_SURFACE) {
      const entries = complete(['Button']).filter((e) => e !== entry);
      expect(missingPackageEntries(entries, ['Button']), entry).toEqual([entry]);
    }
  });

  it('requires the file package.json names as the vanguard command: it starts the MCP server and link-skills', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
    const command = `package/${pkg.bin.vanguard.replace(/^\.\//, '')}`;
    expect(command).toBe('package/scripts/vanguard-cli.js');
    expect(missingPackageEntries(complete(['Button']).filter((e) => e !== command), ['Button'])).toEqual([command]);
  });

  it('checks every value export of src/index.ts (298 when Track 2 landed)', () => {
    expect(documentedExports('src/index.ts').size).toBeGreaterThanOrEqual(298);
  });

  // The lottieAnimation dummy moved to src/helpers/lottie-animation.ts (./helpers subpath, W3 spike), so the entry has
  // no inline constant left; the exemption is checked on an entry that has one.
  it('exempts constants defined inline in the entry (no source to document, e.g. a dummy value)', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-entry-'));
    const entry = path.join(dir, 'index.ts');
    fs.writeFileSync(entry, "export const lottieAnimation = '';\nexport { Button } from './core/Button/Button';\n");
    try {
      const names = documentedExports(entry);
      expect(parseEntryExports(entry).has('lottieAnimation')).toBe(true);
      expect(names.has('lottieAnimation')).toBe(false);
      expect(names.has('Button')).toBe(true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('requires the "Portions derived from" section with MUI and Popper notices (watchdog licence point)', () => {
    const full = [
      'Portions derived from',
      '@mui/material@9.5.0 (MIT)',
      '@mui/system@9.5.0 (MIT)',
      'Copyright (c) 2014 Call-Em-All',
      '@popperjs/core@2.11.8 (MIT)',
      'Copyright (c) 2019 Federico Zivolo',
      'Permission is hereby granted, free of charge',
    ].join('\n');
    expect(missingDerivedNoticeLines(full)).toEqual([]);
    expect(missingDerivedNoticeLines('bundled only')).toEqual([
      'Portions derived from',
      '@mui/material@9.5.0 (MIT)',
      '@mui/system@9.5.0 (MIT)',
      'Copyright (c) 2014 Call-Em-All',
      '@popperjs/core@2.11.8 (MIT)',
      'Copyright (c) 2019 Federico Zivolo',
      'Permission is hereby granted, free of charge',
    ]);
  });
});

/** A package root in miniature: package.json with one `types` target and a stylesheet, declarations, src, generator. */
const miniPackage = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-inputs-'));
  const write = (rel: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  };
  write(
    'package.json',
    JSON.stringify({
      name: 'x',
      version: '1.0.0',
      exports: { '.': { types: './dist/types/index.d.ts', import: './dist/index.js' }, './Button': { types: './dist/types/index.d.ts', import: './dist/subpaths/Button.js' }, './style.css': './dist/x.css' },
      peerDependencies: { react: '>=19' },
    }),
  );
  write('src/Button.tsx', 'export const Button = 1;');
  write('src/stories/Button.story.tsx', 'export const S = {};');
  write('scripts/generate-agent-docs.mjs', '// generator');
  write('dist/types/index.d.ts', 'export declare const Button: number;');
  write('dist/index.js', 'export const Button = 1;');
  write('dist/subpaths/Button.js', "'use client';\nexport { Button } from '../index.js';");
  write('dist/x.css', '.a{}');
  write('skills/vanguard/SKILL.md', 'the skill');
  return { dir, write };
};

describe('the shipped docs belong to the shipped code (review R-F4 finding 12)', () => {
  it('the gate passes a package whose recorded fingerprint matches, and names each part that differs', () => {
    const { dir, write } = miniPackage();
    try {
      write(`docs/${INPUTS_FILE}`, JSON.stringify(inputsRecord({ root: dir, pkgRoot: dir })));
      expect(docsInputsProblem(dir, dir)).toBeNull();
      write('dist/types/index.d.ts', 'export declare const Button: string;');
      expect(docsInputsProblem(dir, dir)).toMatch(/declarations differ/);
      write(`docs/${INPUTS_FILE}`, JSON.stringify(inputsRecord({ root: dir, pkgRoot: dir })));
      write('src/stories/Button.story.tsx', 'export const S = { args: {} };');
      expect(docsInputsProblem(dir, dir)).toMatch(/sources differ/);
      write(`docs/${INPUTS_FILE}`, JSON.stringify(inputsRecord({ root: dir, pkgRoot: dir })));
      write('scripts/generate-agent-docs.mjs', '// generator, changed');
      expect(docsInputsProblem(dir, dir)).toMatch(/generator differ/);
      write(`docs/${INPUTS_FILE}`, JSON.stringify(inputsRecord({ root: dir, pkgRoot: dir })));
      write('package.json', JSON.stringify({ ...JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')), version: '1.0.1' }));
      expect(docsInputsProblem(dir, dir)).toMatch(/version differ/);
      fs.rmSync(path.join(dir, 'docs', INPUTS_FILE));
      expect(docsInputsProblem(dir, dir)).toMatch(/missing/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('the fingerprint covers what the docs read from the build and from package.json: entry files, peers, commands', () => {
    const { dir, write } = miniPackage();
    try {
      const record = () => write(`docs/${INPUTS_FILE}`, JSON.stringify(inputsRecord({ root: dir, pkgRoot: dir })));
      const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
      record();
      expect(docsInputsProblem(dir, dir)).toBeNull();
      // the directive the Next.js section is written from
      write('dist/subpaths/Button.js', "export { Button } from '../index.js';");
      expect(docsInputsProblem(dir, dir)).toMatch(/\(entries differ\)/);
      record();
      fs.rmSync(path.join(dir, 'dist/subpaths/Button.js'));
      expect(docsInputsProblem(dir, dir)).toMatch(/\(entries differ\)/);
      expect(staleBuildProblem({ root: dir, pkgRoot: dir })).toMatch(/missing \(dist\/subpaths\/Button\.js\)/);
      write('dist/subpaths/Button.js', "export { Button } from '../index.js';");
      record();
      write('package.json', JSON.stringify({ ...pkg, peerDependencies: { react: '>=20' } }));
      expect(docsInputsProblem(dir, dir)).toMatch(/\(package differ\)/);
      write('package.json', JSON.stringify({ ...pkg, bin: { x: './cli.js' } }));
      expect(docsInputsProblem(dir, dir)).toMatch(/\(package differ\)/);
      write('package.json', JSON.stringify({ ...pkg, scripts: { postinstall: 'node x.js' } }));
      expect(docsInputsProblem(dir, dir)).toMatch(/\(package differ\)/);
      // what the docs do not state does not count
      write('package.json', JSON.stringify({ ...pkg, scripts: { test: 'vitest' }, devDependencies: { vitest: '4' } }));
      expect(docsInputsProblem(dir, dir)).toBeNull();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('the fingerprint names the skill of its own generation: docs written without it do not vouch for another skill', () => {
    const { dir, write } = miniPackage();
    try {
      write(`docs/${INPUTS_FILE}`, JSON.stringify(inputsRecord({ root: dir, pkgRoot: dir, skill: 'the skill' })));
      expect(docsInputsProblem(dir, dir)).toBeNull();
      // generated again without writing the skill (--no-skill): the shipped skill is the one from before
      write(`docs/${INPUTS_FILE}`, JSON.stringify(inputsRecord({ root: dir, pkgRoot: dir, skill: 'the skill, as the code is now' })));
      expect(docsInputsProblem(dir, dir)).toMatch(/\(skill differ\)/);
      write('skills/vanguard/SKILL.md', 'something else entirely');
      expect(docsInputsProblem(dir, dir)).toMatch(/\(skill differ\)/);
      write('skills/vanguard/SKILL.md', 'the skill, as the code is now');
      expect(docsInputsProblem(dir, dir)).toBeNull();
      fs.rmSync(path.join(dir, 'skills'), { recursive: true });
      expect(docsInputsProblem(dir, dir)).toMatch(/\(skill differ\)/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('machine files and the folders above the checkout are not sources', () => {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-inputs-'));
    // a checkout under folders named like the ones the freshness check leaves out
    const dir = path.join(base, 'stories', 'exports-meta', 'checkout');
    const write = (rel: string, text: string) => {
      fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
      fs.writeFileSync(path.join(dir, rel), text);
    };
    try {
      write('package.json', JSON.stringify({ name: 'x', version: '1.0.0', exports: { '.': { types: './dist/types/index.d.ts', import: './dist/index.js' } } }));
      write('dist/types/index.d.ts', 'export declare const Button: number;');
      write('dist/index.js', 'export const Button = 1;');
      write('src/index.ts', 'export const Button = 1;');
      const past = new Date(Date.now() - 60_000);
      fs.utimesSync(path.join(dir, 'src/index.ts'), past, past);
      expect(staleBuildProblem({ root: dir, pkgRoot: dir })).toBeNull();
      const before = inputsRecord({ root: dir, pkgRoot: dir });
      for (const name of ['.DS_Store', 'Thumbs.db', 'desktop.ini']) write(`src/${name}`, 'written by a file manager');
      expect(staleBuildProblem({ root: dir, pkgRoot: dir })).toBeNull();
      expect(inputsRecord({ root: dir, pkgRoot: dir })).toEqual(before);
      write('src/index.ts', 'export const Button = 2;');
      expect(staleBuildProblem({ root: dir, pkgRoot: dir })).toMatch(/older than its sources \(src\/index\.ts/);
      expect(inputsRecord({ root: dir, pkgRoot: dir }).sources).not.toBe(before.sources);
    } finally {
      fs.rmSync(base, { recursive: true, force: true });
    }
  });

  it('the generator refuses missing build facts and a build older than its sources', () => {
    const { dir, write } = miniPackage();
    try {
      const past = new Date(Date.now() - 60_000);
      for (const f of ['src/Button.tsx', 'src/stories/Button.story.tsx']) fs.utimesSync(path.join(dir, f), past, past);
      expect(staleBuildProblem({ root: dir, pkgRoot: dir })).toBeNull();
      write('src/Button.tsx', 'export const Button = 2;');
      expect(staleBuildProblem({ root: dir, pkgRoot: dir })).toMatch(/older than its sources \(src\/Button\.tsx/);
      fs.utimesSync(path.join(dir, 'src/Button.tsx'), past, past);
      write('src/stories/Button.story.tsx', 'export const S = { args: { a: 1 } };');
      expect(staleBuildProblem({ root: dir, pkgRoot: dir }), 'a story is not a build input').toBeNull();
      fs.rmSync(path.join(dir, 'dist/x.css'));
      expect(staleBuildProblem({ root: dir, pkgRoot: dir })).toMatch(/missing \(dist\/x\.css\)/);
    } finally {
      fs.rmSync(path.join(dir), { recursive: true, force: true });
    }
  });
});
