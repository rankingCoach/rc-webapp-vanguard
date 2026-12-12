/**
 * Coverage C2 row 19: a tsconfig `paths` alias under the package name (`"vanguard/*": ["./node_modules/…/*"]`) maps a
 * subpath import onto a file path, so TypeScript never reads the package `exports` and `vanguard/Select` does not
 * resolve. Reported only: the alias may serve other tools, and its replacement is the plain package resolution.
 */
import fs from 'node:fs';
import path from 'node:path';
import { lineOf, ts, walk } from '../lib/common.mjs';

export const TSCONFIG = /^tsconfig(\..+)?\.json$/;

export const reportTsPathAliases = (file, text, report, packageNames) => {
  const { config } = ts.parseConfigFileTextToJson(file, text);
  for (const [key, targets] of Object.entries(config?.compilerOptions?.paths ?? {})) {
    if (!packageNames.some((p) => key.startsWith(`${p}/`))) continue;
    const at = text.indexOf(JSON.stringify(key));
    report.skip(file, lineOf(text, Math.max(at, 0)), 'ts-paths-alias', `${key} → ${[targets].flat().join(', ')}`);
  }
};

/** The tsconfig files beside the nearest config at or above a target directory, plus those inside it. */
export const tsconfigFiles = (root) => {
  if (!fs.statSync(root).isDirectory()) return [];
  const nearest = ts.findConfigFile(root, ts.sys.fileExists);
  const beside = nearest
    ? fs.readdirSync(path.dirname(nearest)).filter((name) => TSCONFIG.test(name)).map((name) => path.join(path.dirname(nearest), name))
    : [];
  const inside = walk(root, ['.json']).filter((file) => TSCONFIG.test(path.basename(file)));
  return [...new Set([...beside, ...inside])].sort();
};
