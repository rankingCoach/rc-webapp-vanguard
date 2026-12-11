import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { compileString } from 'sass';

/** Spec helper: compiles one SCSS file of src as the build does (the @styles alias, src/styles on the load path). */
export const repoRoot = path.resolve(__dirname, '../..');
const scssOptions = (file: string) => ({
  url: pathToFileURL(path.join(repoRoot, file)),
  loadPaths: [path.join(repoRoot, 'src/styles'), repoRoot],
  importers: [
    {
      findFileUrl: (url: string) =>
        url.startsWith('@styles/')
          ? pathToFileURL(path.join(repoRoot, 'src/styles', url.slice('@styles/'.length)))
          : null,
    },
  ],
  logger: { warn: () => {} },
});
export const compileScssFile = (file: string): string =>
  compileString(fs.readFileSync(path.join(repoRoot, file), 'utf8'), scssOptions(file)).css;
/** Same compile with a source map, to trace a compiled declaration back to the SCSS line that wrote it. */
export const compileScssFileWithMap = (file: string) => {
  const out = compileString(fs.readFileSync(path.join(repoRoot, file), 'utf8'), {
    ...scssOptions(file),
    sourceMap: true,
  });
  return { css: out.css, map: out.sourceMap! };
};

/** Removes CSS comments, string-aware: a quoted `/*` or `*\/` opens or closes nothing (R1-17 F5). */
export const stripCssComments = (css: string): string => {
  let out = '';
  let quote: string | null = null;
  for (let i = 0; i < css.length; i += 1) {
    const ch = css[i];
    if (quote) {
      out += ch;
      if (ch === '\\' && i + 1 < css.length) out += css[++i];
      else if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      out += ch;
    } else if (ch === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      i = end < 0 ? css.length : end + 1;
    } else {
      out += ch;
    }
  }
  return out;
};
