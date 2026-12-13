import fs from 'node:fs';
import path from 'node:path';
import {
  isFunctionNode,
  isSimpleBlockNode,
  isTokenNode,
  parseListOfComponentValues,
  type ComponentValue,
} from '@csstools/css-parser-algorithms';
import { isTokenIdent, tokenize, TokenType } from '@csstools/css-tokenizer';
import postcss from 'postcss';
import { compileString } from 'sass';
import ts from 'typescript5';
import { expect, test } from 'vitest';
import { readRegistry, renderAll } from '../../scripts/generate-vanguard-config.mjs';
import { compileScssFile, repoRoot } from './_spec-scss';

type Sheet = { file: string; css: string };
type Reader = { at: string } & ({ fallback: string | null } | { block: string });
type Omission = { id: string; var: string; designLanguage: string; source: { classicFallback: string } };

function stylesheetEntries(files: string[], readFile: (file: string) => string) {
  const product = files.filter((file) =>
    !/(^|\/)(stories|test-utils|_showcase)\//.test(file) && !/\.(?:stories|spec|test)\./.test(file));
  const directPartials = new Set<string>();
  for (const file of product.filter((entry) => /\.[cm]?[jt]sx?$/.test(entry))) {
    for (const { fileName } of ts.preProcessFile(readFile(file), true, true).importedFiles) {
      const basename = path.basename(fileName.split(/[?#]/)[0]);
      if (basename.startsWith('_') && basename.endsWith('.scss')) directPartials.add(basename);
    }
  }
  // Match every occurrence of an imported basename so aliases cannot hide a Sass entry.
  return product.filter((file) => {
    const basename = path.basename(file);
    if (file.endsWith('.scss')) return !basename.startsWith('_') || directPartials.has(basename);
    return file.endsWith('.css') && !file.endsWith('.generated.css');
  });
}

const identifier = (node: ComponentValue) =>
  isTokenNode(node) && isTokenIdent(node.value) ? node.value[4].value : undefined;

function collectReaders(sheets: Sheet[], tokens: Set<string>) {
  const readers = new Map<string, Reader[]>();
  function add(token: string, reader: Reader) {
    const reads = readers.get(token) ?? [];
    reads.push(reader);
    readers.set(token, reads);
  }

  function visit(values: ComponentValue[], at: string) {
    for (const node of values) {
      if (isFunctionNode(node) && node.getName().toLowerCase() === 'var') {
        const token = node.value.map(identifier).find(Boolean);
        if (token && tokens.has(token)) {
          const comma = node.value.findIndex((child) => isTokenNode(child) && child.value[0] === TokenType.Comma);
          const fallback = comma < 0 ? null : node.value.slice(comma + 1).map(String).join('').trim();
          add(token, { at, fallback });
        }
      }
      if (isFunctionNode(node) || isSimpleBlockNode(node)) visit(node.value, at);
    }
  }

  function visitStyleQueries(values: ComponentValue[], at: string, insideStyle = false) {
    for (const node of values) {
      const token = insideStyle ? identifier(node) : undefined;
      if (token && tokens.has(token)) add(token, { at, block: `style query reads ${token}` });
      if (isFunctionNode(node)) {
        visitStyleQueries(node.value, at, insideStyle || node.getName().toLowerCase() === 'style');
      } else if (isSimpleBlockNode(node)) {
        visitStyleQueries(node.value, at, insideStyle);
      }
    }
  }

  for (const { file, css } of sheets) {
    const tree = postcss.parse(css, { from: file });
    tree.walkAtRules((rule) => {
      const name = rule.name.toLowerCase();
      const at = `${file}:${rule.source?.start?.line ?? '?'} @${rule.name}`;
      if (name === 'property') {
        const token = parseListOfComponentValues(tokenize({ css: rule.params })).map(identifier).find(Boolean);
        if (token && tokens.has(token)) add(token, { at, block: `@property ${token} changes fallback resolution` });
      } else if (/style\(|\\/i.test(rule.params)) {
        visitStyleQueries(parseListOfComponentValues(tokenize({ css: rule.params })), at);
      }
    });
    tree.walkDecls((decl) => {
      if (!/var\(|\\/i.test(decl.value)) return;
      const location = decl.source?.start?.line ?? '?';
      const selector = decl.parent?.type === 'rule' ? decl.parent.selector : '';
      visit(parseListOfComponentValues(tokenize({ css: decl.value })), `${file}:${location} ${selector} · ${decl.prop}`);
    });
  }
  return readers;
}

function unsafeOmissions(rows: Omission[], readers: Map<string, Reader[]>) {
  const problems: string[] = [];
  for (const { id, var: token, designLanguage, source } of rows) {
    const expected = source.classicFallback;
    const value = typeof expected === 'string' ? parseListOfComponentValues(tokenize({ css: expected })) : [];
    const dependsOnElement = (nodes: ComponentValue[]): boolean => nodes.some((node) => {
      if (isFunctionNode(node) && ['var', 'attr'].includes(node.getName().toLowerCase())) return true;
      return (isFunctionNode(node) || isSimpleBlockNode(node)) && dependsOnElement(node.value);
    });
    if (!expected || expected !== designLanguage || dependsOnElement(value) ||
        /^(?:inherit|initial|revert|revert-layer|unset)$/i.test(expected)) {
      problems.push(`${id}: expected an element-independent compiled fallback equal to the design-language value`);
      continue;
    }
    const reads = readers.get(token) ?? [];
    if (!reads.length) problems.push(`${id}: no compiled CSS reader`);
    for (const reader of reads) {
      if ('block' in reader) {
        problems.push(`${id}: ${reader.at} · ${reader.block}`);
      } else if (reader.fallback !== expected) {
        problems.push(`${id}: ${reader.at} reads ${reader.fallback ?? '<no fallback>'}; expected ${expected}`);
      }
    }
  }
  return problems;
}

const row = { id: 'fixture.size', var: '--fixture-size', designLanguage: '24px', source: { classicFallback: '24px' } };

test('omission proof checks every compiled reader, including nested and missing fallbacks', () => {
  const measure = (css: string, knob = row) => unsafeOmissions(
    [knob],
    collectReaders([{ file: 'fixture.css', css }], new Set([knob.var])),
  );
  expect(measure('.a { width: var(--fixture-size, 24px) }')).toEqual([]);
  expect(measure('.a { /* width: var(--fixture-size, 24px) */ width: var(--fixture-size, 12px) }')).toEqual([
    expect.stringContaining('reads 12px; expected 24px'),
  ]);
  expect(measure('.a { width: var(--fixture-size, 24px) } .b { width: var(--host-size, VAR(--fixture-size)) }'))
    .toEqual([expect.stringContaining('reads <no fallback>; expected 24px')]);
  const alias = 'var(--host-size, 24px)';
  expect(measure('.a { width: var(--fixture-size, var(--host-size, 24px)) }', {
    ...row, designLanguage: alias, source: { classicFallback: alias },
  })).toEqual([expect.stringContaining('element-independent')]);
});

test('a registered initial value blocks omission even when the ordinary fallback matches', () => {
  const css = "@property --fixture-size { syntax: '<length>'; inherits: true; initial-value: 12px; }" +
    '.box { min-height: var(--fixture-size, 24px) }';
  const readers = collectReaders([{ css, file: 'registration.css' }], new Set([row.var]));
  expect(unsafeOmissions([row], readers)).toEqual([expect.stringContaining('@property --fixture-size')]);
});

test('a nested style query blocks omission even when the ordinary fallback matches', () => {
  const css = '@container (inline-size > 10px) and style((--other) or (--fixture-size: 24px)) {' +
    '.box { min-height: var(--fixture-size, 24px) } }';
  const readers = collectReaders([{ css, file: 'query.css' }], new Set([row.var]));
  expect(unsafeOmissions([row], readers)).toEqual([expect.stringContaining('style query reads --fixture-size')]);
});

test('direct WordPress Sass partial imports contribute their compiled readers', () => {
  const files = {
    'index-wordpress.ts': "import './styles/_wp-height.scss';",
    'styles/_wp-height.scss': '$height: 12px; .wp-box { min-height: var(--fixture-size, $height) }',
    'styles/_unrelated.scss': '$mixin-argument: false;',
  };
  const selected = stylesheetEntries(Object.keys(files), (file) => files[file]);
  const sheets = selected.map((file) => ({ file, css: compileString(files[file]).css }));
  expect(selected).toEqual(['styles/_wp-height.scss']);
  expect(unsafeOmissions([row], collectReaders(sheets, new Set([row.var])))).toEqual([
    expect.stringContaining('reads 12px; expected 24px'),
  ]);
});

test('each omitted default falls back to the same value at every compiled CSS reader in both bundles', () => {
  const registry = readRegistry(repoRoot);
  const rows: Omission[] = registry.knobs.filter((knob) => knob.source?.omitDefault);
  const names = new Set(rows.map((row) => row.var));
  // Compiling the union of component sheets covers both entries and any WordPress-only readers.
  const src = path.join(repoRoot, 'src');
  const files = fs.readdirSync(src, { recursive: true, encoding: 'utf8' });
  const shipped = stylesheetEntries(files, (file) => fs.readFileSync(path.join(src, file), 'utf8'))
    .map((file) => path.join('src', file))
    .map((file) => ({
      file,
      css: file.endsWith('.scss') ? compileScssFile(file) : fs.readFileSync(path.join(repoRoot, file), 'utf8'),
    }));
  const componentReaders = collectReaders(shipped, names);
  const generated = renderAll(registry);

  for (const file of [
    'src/vanguard-config/vanguard-tokens.generated.css',
    'src/vanguard-config/vanguard-tokens.wordpress.generated.css',
  ]) {
    const bundleReaders = collectReaders([{ file, css: generated[file] }], names);
    const readers = new Map([...names].map((name) => [
      name, [...componentReaders.get(name) ?? [], ...bundleReaders.get(name) ?? []],
    ]));
    expect.soft(unsafeOmissions(rows, readers), file).toEqual([]);
  }
});
