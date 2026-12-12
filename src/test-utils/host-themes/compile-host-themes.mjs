#!/usr/bin/env node
/**
 * Compiles rc-webapp's Direct Channel co-brand theme twice, as it ships ($generateDark: false) and dark-enabled
 * ($generateDark: true), into ./generated/ for readHostThemes (host-themes.ts). The output is never committed: the
 * folder ignores itself, and rc-webapp's sources are only read.
 *
 *   HOST_THEME_SASS=<dir of sass >= 1.79> node src/test-utils/host-themes/compile-host-themes.mjs <rc-webapp>/html/theming
 *
 * rc's theme needs Dart Sass >= 1.79 (color.to-space); this repo pins 1.62, so pass a newer install's package dir in
 * HOST_THEME_SASS (rc-webapp's own node_modules/sass, or the one `npm exec --package sass@1.97.3` cached, as C1 used).
 *
 * Same inputs as the C1 shadcn audit (inventory/c1-shadcn-audit/audit.py): default-theme.scss with its Vanguard
 * spacing import pointed at this repo's src/styles/_spacings.scss, then the Direct Channel definition without its
 * own default-theme import.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const sass = createRequire(import.meta.url)(process.env.HOST_THEME_SASS ? path.resolve(process.env.HOST_THEME_SASS) : 'sass');
const [major, minor] = sass.info.split('\t')[1].split('.').map(Number);
if (major === 1 && minor < 79) {
  console.error(`Dart Sass ${sass.info.split('\t')[1]} cannot compile rc's theme (needs >= 1.79); set HOST_THEME_SASS.`);
  process.exit(2);
}
const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../../..');
const theming = process.argv[2] && path.resolve(process.argv[2]);
if (!theming || !fs.existsSync(path.join(theming, 'default-theme.scss'))) {
  console.error('usage: compile-host-themes.mjs <rc-webapp>/html/theming');
  process.exit(2);
}

const expectOnce = (text, needle, file) => {
  if (text.split(needle).length !== 2) throw new Error(`Expected exactly one ${JSON.stringify(needle)} in ${file}; recheck the theme inputs.`);
};

const basePath = path.join(theming, 'default-theme.scss');
const spacingImport = './../vanguard/src/styles/utilities/spacings';
let base = fs.readFileSync(basePath, 'utf8');
expectOnce(base, spacingImport, basePath);
base = base.replace(spacingImport, path.join(repo, 'src/styles/_spacings.scss'));

const directPath = path.join(theming, 'definitions/direct-channel/direct-channel.scss');
const [entry, ...rest] = fs.readFileSync(directPath, 'utf8').split('\n');
if (entry.trim() !== '@import "../../default-theme.scss";') throw new Error(`${directPath} changed its entry import; recheck the theme inputs.`);
const direct = rest.join('\n');
expectOnce(direct, '$generateDark: false;', directPath);

const out = path.join(here, 'generated'); // plain name: a dot-folder changes import.meta.glob's key format
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, '.gitignore'), '*\n');
const variants = {
  'direct-channel-shipped': direct,
  'direct-channel-dark-enabled': direct.replace('$generateDark: false;', '$generateDark: true;'),
};
for (const [name, definition] of Object.entries(variants)) {
  const { css } = sass.compileString(`${base}\n${definition}`, {
    loadPaths: [theming, path.dirname(directPath)],
    style: 'expanded',
    logger: { warn: () => {}, debug: () => {} },
  });
  fs.writeFileSync(path.join(out, `${name}.css`), `/* compiled from ${theming} (read-only) */\n${css}\n`);
  console.log(`${name}.css ${css.length} bytes`);
}
