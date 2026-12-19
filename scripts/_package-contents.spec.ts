import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseEntryExports } from './generate-agent-docs.mjs';
import { docsInputsProblem, documentedExports, missingDerivedNoticeLines, missingPackageEntries } from './check-package-contents.mjs';
import { inputsRecord, INPUTS_FILE, staleBuildProblem } from './agent-inputs.mjs';

const AGENT_SURFACE = [
  'package/docs/mcp/vanguard-mcp.json',
  'package/docs/theme/host-theme.template.css',
  'package/docs/theme/host-collisions.md',
  'package/docs/theme/knobs.md',
  'package/docs/agent-surface.inputs.json',
  'package/scripts/vanguard-mcp.mjs',
  'package/scripts/vanguard-link-skills.mjs',
  'package/scripts/agent-surface.mjs',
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
  write('package.json', JSON.stringify({ name: 'x', version: '1.0.0', exports: { '.': { types: './dist/types/index.d.ts', import: './dist/index.js' }, './style.css': './dist/x.css' } }));
  write('src/Button.tsx', 'export const Button = 1;');
  write('src/stories/Button.story.tsx', 'export const S = {};');
  write('scripts/generate-agent-docs.mjs', '// generator');
  write('dist/types/index.d.ts', 'export declare const Button: number;');
  write('dist/x.css', '.a{}');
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
