#!/usr/bin/env node
// Package gate (Track 2): the packed tarball must ship docs/llms.txt, skills/vanguard/SKILL.md, the rest of the agent
// surface (AGENT_SURFACE_ENTRIES) and one docs/components/<Name>.md per value export of src/index.ts, and the shipped
// docs must belong to the shipped code: the fingerprint the generator recorded (docs/agent-surface.inputs.json,
// scripts/agent-inputs.mjs) must equal the one recomputed from the archive (version, exports, package fields,
// declarations, stylesheets, entry files, the skill) and from this checkout (generator modules, src/ with its stories).
// Usage: node scripts/check-package-contents.mjs <tgz>
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

import { differingParts, INPUTS_FILE, INPUTS_FORMAT, shippedParts, SKILL_FILE, sourceParts } from './agent-inputs.mjs';
import { parseEntryExports } from './generate-agent-docs.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Value exports that get a docs page: every name the entry exports (generator's parseEntryExports) except constants
 * defined inline in the entry itself (backward-compat dummies such as `lottieAnimation`, no source to document).
 */
export const documentedExports = (entryFile) => {
  const names = parseEntryExports(entryFile);
  const src = fs.readFileSync(entryFile, 'utf8');
  for (const m of src.matchAll(/export\s+(?:const|function|class)\s+([A-Za-z0-9_$]+)/g)) names.delete(m[1]);
  return names;
};

/** Lines the "Portions derived from" section of THIRD_PARTY_NOTICES.txt must contain (licence of ported code). */
export const DERIVED_NOTICE_LINES = [
  'Portions derived from',
  '@mui/material@9.5.0 (MIT)',
  '@mui/system@9.5.0 (MIT)',
  'Copyright (c) 2014 Call-Em-All',
  '@popperjs/core@2.11.8 (MIT)',
  'Copyright (c) 2019 Federico Zivolo',
  'Permission is hereby granted, free of charge',
];

export const missingDerivedNoticeLines = (text) => DERIVED_NOTICE_LINES.filter((line) => !text.includes(line));

/**
 * The rest of the agent surface (fast track F4): the MCP data and the host theme template the generator writes, the
 * command that starts the MCP server and `vanguard link-skills` (scripts/vanguard-cli.js, the target of
 * package.json `bin.vanguard`), those two modules, and the generator's modules.
 */
export const AGENT_SURFACE_ENTRIES = [
  'package/scripts/vanguard-cli.js',
  'package/docs/mcp/vanguard-mcp.json',
  'package/docs/theme/host-theme.template.css',
  'package/docs/theme/host-collisions.md',
  'package/docs/theme/knobs.md',
  `package/docs/${INPUTS_FILE}`,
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

/**
 * Why the docs in an extracted package (`pkgDir`, the archive's package/) do not belong to it, or null: the recorded
 * fingerprint against the shipped parts recomputed from `pkgDir` and the source parts from the checkout `root`.
 */
export const docsInputsProblem = (pkgDir, root = ROOT) => {
  const file = path.join(pkgDir, 'docs', INPUTS_FILE);
  if (!fs.existsSync(file)) return `docs/${INPUTS_FILE} is missing`;
  const recorded = JSON.parse(fs.readFileSync(file, 'utf8'));
  const actual = { format: INPUTS_FORMAT, ...shippedParts(pkgDir), ...sourceParts(root) };
  const differ = differingParts(recorded, actual);
  return differ.length ? `docs/${INPUTS_FILE}: the shipped docs were generated from other inputs (${differ.join(', ')} differ); rebuild (pnpm run build-lib) and pack again` : null;
};

/**
 * Required tarball entries that are absent, in a stable order (llms.txt, skill, the rest of the agent surface, then
 * pages by export order).
 */
export const missingPackageEntries = (entries, exportNames) => {
  const present = new Set(entries.map((e) => e.replace(/\/$/, '')));
  const required = [
    'package/docs/llms.txt',
    'package/skills/vanguard/SKILL.md',
    ...AGENT_SURFACE_ENTRIES,
    ...[...exportNames].map((n) => `package/docs/components/${n}.md`),
  ];
  return required.filter((e) => !present.has(e));
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const tgz = process.argv[2];
  if (!tgz) {
    console.error('usage: check-package-contents.mjs <tgz>');
    process.exit(2);
  }
  const entries = execFileSync('tar', ['-tzf', tgz], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    .split('\n')
    .filter(Boolean);
  const names = documentedExports(path.join(ROOT, 'src/index.ts'));
  const missing = missingPackageEntries(entries, names);
  for (const notices of ['package/dist/THIRD_PARTY_NOTICES.txt', 'package/dist-wordpress/THIRD_PARTY_NOTICES.txt']) {
    if (!entries.includes(notices)) {
      missing.push(notices);
      continue;
    }
    const text = execFileSync('tar', ['-xOzf', tgz, notices], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    for (const line of missingDerivedNoticeLines(text)) missing.push(`${notices}: ${line}`);
  }
  if (entries.includes(`package/docs/${INPUTS_FILE}`)) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vg-pack-'));
    try {
      // the skill is one of the fingerprint's parts; an archive without it is already reported above
      const skill = entries.includes(`package/${SKILL_FILE}`) ? [`package/${SKILL_FILE}`] : [];
      execFileSync('tar', ['-xzf', tgz, '-C', tmp, 'package/package.json', 'package/docs', 'package/dist', ...skill], { maxBuffer: 64 * 1024 * 1024 });
      const problem = docsInputsProblem(path.join(tmp, 'package'));
      if (problem) missing.push(problem);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  }
  if (missing.length > 0) {
    console.error(`package contents: ${missing.length} missing\n${missing.join('\n')}`);
    process.exit(1);
  }
  console.log(
    `package contents: llms.txt, SKILL.md, the MCP server and data, the theme template, collision lists and knobs list, ${names.size} component pages and the derived-code notices (both bundles) present; the docs match the shipped code and this checkout`,
  );
}
