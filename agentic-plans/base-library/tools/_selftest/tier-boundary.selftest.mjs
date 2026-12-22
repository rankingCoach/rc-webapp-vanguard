// tier-boundary.mjs self-test of its command line (PR review of the tools, findings 3 and 4, fixed 2026-12-22):
// `node _selftest/tier-boundary.selftest.mjs`. No build: a fixture checkout of three folders in a temporary directory.
// The rules themselves, and the real tree against the baseline, are held by scripts/_tier-boundary.spec.ts.
import { linkSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, expectTrue, finish, runTool, scratch, sha256File, writeJson } from './lib.mjs';

const T = 'tier-boundary.mjs';
const dir = scratch('tier-boundary');
const p = (f) => path.join(dir, f);
const root = p('checkout');
const write = (rel, content) => {
  const file = path.join(root, rel);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, content);
};

write('src/tiers.json', JSON.stringify({
  version: 1,
  folders: { 'core/Spring': { tier: 'primitives' }, 'core/Rel': { tier: 'primitives' }, 'core/Abs': { tier: 'primitives' } },
  shared: { 'services/host.ts': 'host' },
}));
write('src/index.ts', ['Spring', 'Rel', 'Abs'].map((name) => `export * from './core/${name}/${name}';`).join('\n'));
write('src/core/Spring/Spring.tsx', "import { useSpring } from 'react-spring';\nexport const Spring = useSpring;\n");
write('src/core/Rel/Rel.tsx', "import { host } from '../../services/host';\nexport const Rel = host;\n");
// the same host file by a path from the project root, as Vite resolves it; one that points at nothing; one outside src/
write('src/core/Abs/Abs.tsx', [
  "import { host } from '/src/services/host.ts';",
  "import { gone } from '/src/services/gone';",
  "import { tool } from '/tools/tool';",
  'export const Abs = [host, gone, tool];',
].join('\n'));
write('src/services/host.ts', 'export const host = 1;\n');
write('tools/tool.ts', 'export const tool = 1;\n');

// ---------------------------------------------------------------- finding 4: a root-relative import is an import
expect('the fixture has a complete manifest and its violations are written', runTool(T, ['--root', root, '--out', p('all.json')]), 0);
const { entries } = JSON.parse(readFileSync(p('all.json'), 'utf8'));
const found = entries.join(' | ');
expectTrue('a relative import of a host file is a host violation', entries.includes('host src/core/Rel/Rel.tsx -> src/services/host.ts'), found);
expectTrue('the same file imported from the project root is one too (it was dropped as a built-in)', entries.includes('host src/core/Abs/Abs.tsx -> src/services/host.ts'), found);
expectTrue('a root-relative import that points at nothing is unresolved', entries.includes('unresolved src/core/Abs/Abs.tsx -> /src/services/gone'), found);
expectTrue('a root-relative import outside src/ is an outside import', entries.includes('outside src/core/Abs/Abs.tsx -> src/../tools/tool.ts'), found);

// ---------------------------------------------------------------- finding 3: --out may not be the baseline under any name
const absorbed = 'third-party core/Spring (primitives): react-spring';
expectTrue('the fixture has the violation the baseline lacks', entries.includes(absorbed), found);
const thin = writeJson(p('thin.json'), { entries: entries.filter((entry) => entry !== absorbed) });
const before = sha256File(thin);
expect('a violation that is not in the baseline fails the check', runTool(T, ['--root', root, '--check', thin, '--out', p('result.json')]), 1, `new: ${absorbed}`);
linkSync(thin, p('hard-link.json'));
expect('--out as a hard link to the baseline is refused (it was written through)', runTool(T, ['--root', root, '--check', thin, '--out', p('hard-link.json')]), 2, 'the same file');
symlinkSync(thin, p('symlink.json'));
expect('--out as a symlink to the baseline is refused', runTool(T, ['--root', root, '--check', thin, '--out', p('symlink.json')]), 2, 'the same file');
expect('--out as another spelling of the baseline is refused', runTool(T, ['--root', root, '--check', thin, '--out', path.join(dir, 'checkout', '..', 'thin.json')]), 2, 'the same file');
expectTrue('the baseline is untouched', sha256File(thin) === before);
expect('and the check against it still fails (it passed once the baseline had absorbed the violation)', runTool(T, ['--root', root, '--check', thin]), 1, `new: ${absorbed}`);
finish('tier-boundary');
