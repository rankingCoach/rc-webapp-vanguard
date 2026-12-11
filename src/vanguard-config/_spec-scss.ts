import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { compileString } from 'sass';

/** Spec helper: compiles one SCSS file of src as the build does (the @styles alias, src/styles on the load path). */
export const repoRoot = path.resolve(__dirname, '../..');
export const compileScssFile = (file: string): string =>
  compileString(fs.readFileSync(path.join(repoRoot, file), 'utf8'), {
    url: pathToFileURL(path.join(repoRoot, file)),
    loadPaths: [path.join(repoRoot, 'src/styles'), repoRoot],
    importers: [
      {
        findFileUrl: (url) =>
          url.startsWith('@styles/')
            ? pathToFileURL(path.join(repoRoot, 'src/styles', url.slice('@styles/'.length)))
            : null,
      },
    ],
    logger: { warn: () => {} },
  }).css;
