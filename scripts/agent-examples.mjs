/**
 * Examples the agent surface ships (component pages, the MCP server's default answer), built from a component's
 * stories and compiled before they ship (scripts/agent-typecheck.mjs): a story becomes a stand-alone snippet that
 * imports only public package specifiers and React, with the story file's own local declarations it uses. A story that
 * needs anything else (a story helper module, a CSS module, Storybook types) gets no snippet. A component whose stories
 * give none gets a minimal example built from its required props, if that compiles.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import { allowedSpecifier, PKG } from './agent-typecheck.mjs';

const require = createRequire(import.meta.url);

export const MAX_SNIPPET = 6000;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const INTERNAL_HOST_RE = /\b[a-z0-9.-]*rankingcoach\.(?:com|de|net|io|local)\b/i;
const ABS_PATH_RE = /(?:\/Users\/|\/home\/|[A-Z]:\\)/;
const SRC_RE = /\bsrc\//;
export const shippable = (text) => !EMAIL_RE.test(text) && !INTERNAL_HOST_RE.test(text) && !ABS_PATH_RE.test(text) && !SRC_RE.test(text);
const STORYBOOK_RE = /^(?:@storybook\/|storybook\/)/;
/** What a Storybook spy (`fn()`, `action('x')`) becomes in a shipped example: a handler that accepts any arguments. */
const NOOP = '(..._args: unknown[]) => {}';

/**
 * Story files of a component's own folder, the ones Storybook shows (its glob takes `_*.stories.tsx` at any depth, and
 * a suite imports its `*.story.tsx` files). The story files come first, so that a story is read where it is written
 * before a suite passes it on: stories/*.story.tsx, then the ones deeper in stories/ (by path), then the folder's
 * _*.stories.tsx suites, then the suites in stories/. A `*.stories.tsx` without the underscore is in no Storybook
 * glob and is not a story file.
 */
export const storyFilesOf = (name, componentFile) => {
  const dir = path.dirname(componentFile);
  if (path.basename(dir) !== name) return [];
  const storyDir = path.join(dir, 'stories');
  const byName = (a, b) => a.localeCompare(b, 'en');
  const isStory = (f) => f.endsWith('.story.tsx');
  const isSuite = (f) => /^_.*\.stories\.tsx$/.test(path.basename(f));
  const direct = fs.existsSync(storyDir) ? fs.readdirSync(storyDir).filter(isStory).sort(byName).map((f) => path.join(storyDir, f)) : [];
  const suites = fs.readdirSync(dir).filter(isSuite).sort(byName).map((f) => path.join(dir, f));
  const under = fs.existsSync(storyDir)
    ? fs
        .readdirSync(storyDir, { recursive: true, withFileTypes: true })
        .filter((d) => d.isFile())
        .map((d) => path.join(d.parentPath ?? d.path, d.name))
        .filter((f) => !direct.includes(f))
        .sort((a, b) => byName(path.relative(storyDir, a).split(path.sep).join('/'), path.relative(storyDir, b).split(path.sep).join('/')))
    : [];
  return [...direct, ...under.filter(isStory), ...suites, ...under.filter(isSuite)];
};

/** A story that only passes another on (`{ ...Imported }`): how a suite lists the stories of its stories/ folder. */
const isForward = (ts, node) => node.properties.length === 1 && ts.isSpreadAssignment(node.properties[0]) && ts.isIdentifier(unwrap(ts, node.properties[0].expression));
/** `_Input.basic.stories.tsx` → `Input.basic`: the name of a suite or story file, for a story that shares its export name with another. */
const suiteLabel = (file) => path.basename(file).replace(/^_/, '').replace(/\.(?:stories|story)\.tsx$/, '');

/**
 * The specifier an example imports `name` from: the preferred one (the documented export's own subpath) when it
 * exports the name, else `<pkg>/<name>`, else another subpath, else the root. null when nothing public exports it.
 */
export const specifierFor = (index, name, prefer) => {
  const hits = index.get(name) ?? [];
  if (!hits.length) return null;
  const specs = hits.map((h) => h.specifier);
  if (prefer && specs.includes(prefer)) return prefer;
  if (specs.includes(`${PKG}/${name}`)) return `${PKG}/${name}`;
  return specs.find((s) => s !== PKG) ?? PKG;
};

const isValue = (index, name) => (index.get(name) ?? []).some((h) => h.value);

/** Import lines for `uses` (Map local name → { imported, type }); null when a name has no public specifier. */
export const importLinesFor = (uses, index, prefer, react = []) => {
  const bySpec = new Map();
  for (const [local, { imported, type }] of uses) {
    const spec = specifierFor(index, imported, prefer);
    if (!spec) return null;
    const typeOnly = type || !isValue(index, imported);
    if (!bySpec.has(spec)) bySpec.set(spec, []);
    bySpec.get(spec).push(`${typeOnly ? 'type ' : ''}${imported === local ? local : `${imported} as ${local}`}`);
  }
  const strip = (x) => x.replace(/^type /, '');
  const lines = [...bySpec]
    .sort(([a], [b]) => a.localeCompare(b, 'en'))
    .map(([spec, names]) => {
      const sorted = [...new Set(names)].sort((a, b) => strip(a).localeCompare(strip(b), 'en'));
      return sorted.every((n) => n.startsWith('type ')) ? `import type { ${sorted.map(strip).join(', ')} } from '${spec}';` : `import { ${sorted.join(', ')} } from '${spec}';`;
    });
  return [...react, ...lines];
};

const unwrap = (ts, n) => {
  while (n && (ts.isAsExpression(n) || ts.isSatisfiesExpression?.(n) || ts.isParenthesizedExpression(n) || ts.isTypeAssertionExpression?.(n))) n = n.expression;
  return n;
};
const propName = (ts, p) => (p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) ? p.name.text : null);
const hasExport = (ts, st) => st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);

/** Identifiers a node refers to (not property names, not JSX attribute names). */
const referencedNames = (ts, node, out = new Set()) => {
  const visit = (n) => {
    if (ts.isIdentifier(n)) {
      const p = n.parent;
      const isName =
        (p && ts.isPropertyAccessExpression(p) && p.name === n) ||
        (p && ts.isPropertyAssignment(p) && p.name === n) ||
        (p && ts.isJsxAttribute(p) && p.name === n) ||
        (p && ts.isQualifiedName(p) && p.right === n) ||
        (p && (ts.isPropertySignature(p) || ts.isMethodSignature(p) || ts.isPropertyDeclaration(p) || ts.isMethodDeclaration(p)) && p.name === n);
      if (!isName) out.add(n.text);
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  return out;
};

/** Top-level facts of a story file: imports (local name → binding), local declarations, meta, stories. */
const readStoryFile = (ts, file) => {
  const text = fs.readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(path.basename(file), text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const imports = new Map();
  const locals = new Map(); // name → statement
  const stories = [];
  let metaNode = null;
  let metaName = null;
  for (const st of sf.statements) {
    if (ts.isExportAssignment(st)) {
      const e = unwrap(ts, st.expression);
      if (ts.isIdentifier(e)) metaName = e.text;
      else if (ts.isObjectLiteralExpression(e)) metaNode = e;
    }
  }
  for (const st of sf.statements) {
    if (ts.isImportDeclaration(st) && ts.isStringLiteral(st.moduleSpecifier)) {
      const from = st.moduleSpecifier.text;
      const clause = st.importClause;
      if (!clause) continue;
      const typeAll = Boolean(clause.isTypeOnly);
      if (clause.name) imports.set(clause.name.text, { from, kind: 'default', type: typeAll });
      const nb = clause.namedBindings;
      if (nb && ts.isNamespaceImport(nb)) imports.set(nb.name.text, { from, kind: 'namespace', type: typeAll });
      if (nb && ts.isNamedImports(nb))
        for (const el of nb.elements) imports.set(el.name.text, { from, kind: 'named', imported: (el.propertyName ?? el.name).text, type: typeAll || el.isTypeOnly });
      continue;
    }
    if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) {
        if (!ts.isIdentifier(d.name)) continue;
        const init = d.initializer ? unwrap(ts, d.initializer) : null;
        if (d.name.text === metaName && init && ts.isObjectLiteralExpression(init)) metaNode = init;
        if (hasExport(ts, st) && init && ts.isObjectLiteralExpression(init)) stories.push({ id: d.name.text, node: init, statement: st });
        else locals.set(d.name.text, st);
      }
      continue;
    }
    if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st) || ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st) || ts.isEnumDeclaration(st)) && st.name) {
      locals.set(st.name.text, st);
    }
  }
  return { sf, imports, locals, stories, metaNode, metaName };
};

/** A node's text with the indentation of its first source line removed from every line (so it can be re-indented). */
const textOf = (node, sf) => {
  const text = node.getText(sf);
  const start = node.getStart(sf);
  const lineStart = sf.text.lastIndexOf('\n', start - 1) + 1;
  const indent = (sf.text.slice(lineStart, start).match(/^[ \t]*/) ?? [''])[0].length;
  if (!indent) return text;
  return text
    .split('\n')
    .map((l, i) => (i === 0 ? l : l.replace(new RegExp(`^[ \\t]{0,${indent}}`), '')))
    .join('\n');
};

const objProp = (ts, obj, key) => obj?.properties.find((p) => ts.isPropertyAssignment(p) && propName(ts, p) === key);

/**
 * Where the story object's own `play` member (interaction-test steps, not usage) is in its statement's text: the
 * [start, end) to take out so the rest reads as the story without it. Its lines when it stands on lines of its own,
 * else the member with its comma. null when the story object has no `play` of its own. Read from the syntax tree: a
 * `play` inside args, a shorthand `play,`, quotes in comments and JSX text cannot be told apart by scanning the text.
 */
export const playRangeOf = (ts, sf, statement, node) => {
  const at = node.properties.findIndex((p) => !ts.isSpreadAssignment(p) && propName(ts, p) === 'play');
  if (at < 0) return null;
  const text = sf.text;
  const member = node.properties[at];
  let start = member.getStart(sf);
  let end = member.getEnd();
  const comma = /^\s*,/.exec(text.slice(end));
  if (comma) end += comma[0].length;
  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  const toLineEnd = /^[ \t]*(?:\r?\n|$)/.exec(text.slice(end));
  if (/^[ \t]*$/.test(text.slice(lineStart, start)) && toLineEnd) {
    start = lineStart;
    end += toLineEnd[0].length;
  } else if (comma) end += /^[ \t]*/.exec(text.slice(end))[0].length;
  else if (at > 0) start = node.properties[at - 1].getEnd(); // the last member of a one-line object: its comma goes too
  const base = statement.getStart(sf);
  return [start - base, Math.min(end, statement.getEnd()) - base];
};

const resolveRelative = (fromFile, spec) => {
  if (!spec.startsWith('.')) return null;
  const base = path.resolve(path.dirname(fromFile), spec);
  return [`${base}.tsx`, `${base}.ts`, path.join(base, 'index.tsx'), path.join(base, 'index.ts'), base].find((f) => /\.tsx?$/.test(f) && fs.existsSync(f) && fs.statSync(f).isFile()) ?? null;
};

/**
 * Stand-alone snippets of a component's stories. Returns [{ id, name, code?, playRange?, snippet?, why? }]: `code` is
 * the story's own statement (the raw source, when shippable and at most MAX_SNIPPET), `playRange` where its `play`
 * member is in `code` (playRangeOf), `snippet` the stand-alone version (not yet compiled), `why` why there is none. Local declarations come from the story file and from the relative modules it
 * imports (story helper files such as `_Button.default.tsx`); Storybook's `fn()` / `action()` spies become no-ops.
 */
export const storySnippets = (name, componentFile, { index, prefer }) => {
  const ts = require('typescript5');
  const cache = new Map();
  const load = (file) => {
    if (!cache.has(file)) cache.set(file, readStoryFile(ts, file));
    return cache.get(file);
  };
  const out = [];
  const seen = new Set();
  for (const file of storyFilesOf(name, componentFile)) {
    const f = load(file);
    const { sf, imports, metaNode } = f;
    const storyById = new Map(f.stories.map((x) => [x.id, x]));
    /** Properties of a story object, `...OtherStory` spreads of the same file expanded (theirs first). */
    const storyProps = (node, depth = 0) => {
      const m = new Map();
      for (const p of node.properties) {
        if (ts.isSpreadAssignment(p)) {
          const e = unwrap(ts, p.expression);
          const base = ts.isIdentifier(e) ? storyById.get(e.text) : null;
          if (!base || depth > 4) return null;
          const inner = storyProps(base.node, depth + 1);
          if (!inner) return null;
          for (const [k, v] of inner) m.set(k, v);
          continue;
        }
        const k = propName(ts, p);
        if (k === null) return null;
        m.set(k, p);
      }
      return m;
    };
    /** Arg entries [key, node] of an args object; `...X.args` of a story or of meta expanded, other spreads kept. */
    const argEntries = (obj, depth = 0) => {
      const list = [];
      for (const p of obj.properties) {
        if (ts.isSpreadAssignment(p)) {
          const e = unwrap(ts, p.expression);
          if (ts.isPropertyAccessExpression(e) && e.name.text === 'args' && ts.isIdentifier(e.expression)) {
            const src = e.expression.text === f.metaName ? metaNode : storyById.get(e.expression.text)?.node;
            const a = src ? objProp(ts, src, 'args') : null;
            const ai = a ? unwrap(ts, a.initializer) : null;
            if (src && !a) continue;
            if (!ai || !ts.isObjectLiteralExpression(ai) || depth > 4) return null;
            const inner = argEntries(ai, depth + 1);
            if (!inner) return null;
            list.push(...inner);
            continue;
          }
          list.push([Symbol('spread'), p]);
          continue;
        }
        const k = propName(ts, p);
        if (k === null) return null;
        list.push([k, p]);
      }
      return list;
    };
    const metaArgs = objProp(ts, metaNode, 'args');
    const metaComponent = objProp(ts, metaNode, 'component');
    for (const story of f.stories) {
      // An export name met again: a suite passing on a story of its stories/ folder is the same story (once is
      // enough); anything else is another story that happens to share the name (`WithLabel` in two suites) and is
      // kept under an id and a name that say which file it is from.
      const again = seen.has(story.id);
      if (again && isForward(ts, story.node)) continue;
      // `:` and not `@`: `Name@Input.basic` reads as an e-mail address, which the docs must not hold
      const id = again ? `${story.id}:${suiteLabel(file)}` : story.id;
      if (seen.has(id)) continue;
      seen.add(id);
      const nameProp = objProp(ts, story.node, 'name');
      const display = `${nameProp && ts.isStringLiteral(nameProp.initializer) ? nameProp.initializer.text : story.id}${again ? ` (${suiteLabel(file)})` : ''}`;
      const raw = story.statement.getText(sf);
      const playRange = playRangeOf(ts, sf, story.statement, story.node);
      const record = { id, name: display, ...(raw.length <= MAX_SNIPPET && shippable(raw) ? { code: raw, ...(playRange ? { playRange } : {}) } : {}) };
      const why = (reason) => out.push({ ...record, why: reason });
      const props = storyProps(story.node);
      if (!props) {
        why('spreads something other than a story of its file');
        continue;
      }
      // Storybook merges meta args and story args; the story's win.
      let entries = [];
      let bad = false;
      for (const a of [metaArgs, props.get('args')]) {
        if (!a) continue;
        const init = ts.isPropertyAssignment(a) ? unwrap(ts, a.initializer) : null;
        const list = init && ts.isObjectLiteralExpression(init) ? argEntries(init) : null;
        if (!list) bad = true;
        else entries.push(...list);
      }
      if (bad) {
        why('args are not an object literal');
        continue;
      }
      const lastIndex = new Map(entries.map(([k], i) => [k, i]));
      entries = entries.filter(([k], i) => typeof k === 'symbol' || lastIndex.get(k) === i);
      const renderProp = props.get('render');
      let render = null;
      if (renderProp) {
        const fn = ts.isMethodDeclaration(renderProp) ? renderProp : ts.isPropertyAssignment(renderProp) ? unwrap(ts, renderProp.initializer) : null;
        if (!fn || !(ts.isArrowFunction(fn) || ts.isFunctionExpression(fn) || ts.isMethodDeclaration(fn)) || fn.parameters.length > 1 || !fn.body) {
          why('render is not a function of args');
          continue;
        }
        render = fn;
      }
      const shownNode = metaComponent ? unwrap(ts, metaComponent.initializer) : null;
      const shown = shownNode && ts.isIdentifier(shownNode) ? shownNode.text : name;
      const spyNames = (file2) =>
        [...load(file2).imports].filter(([, b]) => STORYBOOK_RE.test(b.from) && b.kind === 'named' && ['fn', 'action'].includes(b.imported)).map(([local]) => local);
      const noSpiesIn = (fl, t) => spyNames(fl).reduce((acc, x) => acc.replace(new RegExp(`(?<![\\w$.])${x}\\((?:\\s*(['"\`])[^'"\`]*\\1\\s*)?\\)`, 'g'), NOOP), t);
      const noSpies = (t) => noSpiesIn(file, t);
      const nodes = entries.map(([, p]) => p);
      let body;
      let param = null;
      if (render) {
        param = render.parameters[0] ?? null;
        let expr = ts.isBlock(render.body) ? null : render.body;
        while (expr && ts.isParenthesizedExpression(expr)) expr = expr.expression;
        body = noSpies(ts.isBlock(render.body) ? render.body.statements.map((x) => textOf(x, sf)).join('\n') : expr.getText(sf).includes('\n') ? `return (\n  ${textOf(expr, sf).replace(/\n/g, '\n  ')}\n);` : `return ${expr.getText(sf)};`);
        nodes.push(render.body);
      } else {
        // Args only: Storybook's default render, <Component {...args} />, written as JSX attributes.
        const attrs = [];
        let children = null;
        let skip = null;
        for (const [k, p] of entries) {
          if (typeof k === 'symbol') {
            attrs.push(`{${noSpies(p.getText(sf))}}`);
            continue;
          }
          const value = ts.isShorthandPropertyAssignment(p) ? k : ts.isPropertyAssignment(p) ? noSpies(textOf(p.initializer, sf)) : null;
          if (value === null) skip = `arg ${k} is a method`;
          else if (k === 'children') children = ts.isStringLiteral(p.initializer ?? p) && !/[{}<>]/.test(p.initializer.text) ? p.initializer.text : `{${value}}`;
          else if (!/^[A-Za-z_$][\w$-]*$/.test(k)) skip = `arg ${k} is not a JSX attribute name`;
          else if (value === 'true') attrs.push(k);
          else if (value === NOOP) attrs.push(`${k}={() => {}}`);
          else attrs.push(ts.isPropertyAssignment(p) && ts.isStringLiteral(p.initializer) && !/["\\\n]/.test(p.initializer.text) ? `${k}="${p.initializer.text}"` : `${k}={${value}}`);
        }
        if (skip) {
          why(skip);
          continue;
        }
        if (!attrs.length && children === null) {
          why('no args and no render');
          continue;
        }
        const open = [shown, ...attrs].join(' ');
        body = `return ${children !== null ? `<${open}>${children}</${shown}>` : `<${open} />`};`;
      }
      const argTexts = entries.map(([, p]) => noSpies(textOf(p, sf)));
      // Names the pieces use, closed over the declarations of the story file and of the helper modules it imports.
      const closure = (startNodes, startNames = []) => {
        const uses = new Map();
        const react = new Map();
        const statements = new Map(); // key file#name → { file, st }
        const owner = new Map(); // inlined local name → key
        const queue = [];
        for (const n of startNodes) for (const id of referencedNames(ts, n)) queue.push([file, id]);
        for (const id of startNames) queue.push([file, id]);
        const done = new Set();
        while (queue.length) {
          const [fl, id] = queue.pop();
          const key = `${fl}#${id}`;
          if (done.has(key)) continue;
          done.add(key);
          const ff = load(fl);
          const st = ff.locals.get(id);
          if (st) {
            const k2 = `${fl}#${st.pos}`;
            if (owner.has(id) && owner.get(id) !== k2) return { blocked: `two declarations named ${id}` };
            owner.set(id, k2);
            if (!statements.has(k2)) {
              statements.set(k2, { file: fl, st });
              for (const x of referencedNames(ts, st)) queue.push([fl, x]);
            }
            continue;
          }
          const b = ff.imports.get(id);
          if (!b || spyNames(fl).includes(id)) continue;
          if (b.from === 'react') {
            react.set(id, b);
            continue;
          }
          if (b.kind === 'named' && !STORYBOOK_RE.test(b.from) && index.has(b.imported)) {
            if (uses.has(id) && uses.get(id).imported !== b.imported) return { blocked: `two imports named ${id}` };
            uses.set(id, { imported: b.imported, type: b.type && !(uses.get(id) && !uses.get(id).type) });
            continue;
          }
          const target = b.kind === 'named' ? resolveRelative(fl, b.from) : null;
          if (target && b.imported === id && load(target).locals.has(id)) {
            queue.push([target, id]);
            continue;
          }
          return { blocked: `uses ${b.kind === 'named' ? b.imported : id} from ${b.from}, which the package does not export` };
        }
        return { uses, react, statements };
      };
      // The render parameter's own type, when it resolves; else ComponentProps of the rendered component.
      let propsType = null;
      let typeClosure = null;
      if (param) {
        if (param.type) {
          const c = closure([param.type]);
          if (!c.blocked) {
            typeClosure = c;
            propsType = param.type.getText(sf);
          }
        }
        if (!propsType) propsType = `ComponentProps<typeof ${shown}>`;
      }
      const c = closure(nodes, [shown]);
      if (c.blocked) {
        why(c.blocked);
        continue;
      }
      if (typeClosure) {
        for (const [k, v] of typeClosure.uses) c.uses.set(k, v);
        for (const [k, v] of typeClosure.react) c.react.set(k, v);
        for (const [k, v] of typeClosure.statements) c.statements.set(k, v);
      }
      if (!c.uses.has(shown) && ![...c.statements.values()].some(({ st }) => st.name?.text === shown)) {
        if (index.has(shown)) c.uses.set(shown, { imported: shown, type: false });
        else {
          why(`renders ${shown}, which the package does not export`);
          continue;
        }
      }
      const reactLines = [];
      const reactNamed = [...c.react].filter(([, b]) => b.kind === 'named');
      if (propsType?.startsWith('ComponentProps<')) reactNamed.push(['ComponentProps', { imported: 'ComponentProps', type: true }]);
      const reactDefault = [...c.react].find(([, b]) => b.kind === 'default')?.[0];
      for (const [local, b] of c.react) if (b.kind === 'namespace') reactLines.push(`import * as ${local} from 'react';`);
      const named = [...new Map(reactNamed.map(([local, b]) => [local, `${b.type ? 'type ' : ''}${b.imported === local ? local : `${b.imported} as ${local}`}`])).values()].sort((a, b) =>
        a.replace(/^type /, '').localeCompare(b.replace(/^type /, ''), 'en'),
      );
      if (reactDefault || named.length) reactLines.push(`import ${[reactDefault, named.length ? `{ ${named.join(', ')} }` : null].filter(Boolean).join(', ')} from 'react';`);
      const lines = importLinesFor(c.uses, index, prefer, reactLines);
      if (!lines) {
        why('an import has no public specifier');
        continue;
      }
      const declared = new Set([...c.uses.keys(), ...c.react.keys(), ...[...c.statements.values()].map(({ st }) => st.name?.text)]);
      const fnName = declared.has(story.id) ? `${story.id}Example` : story.id;
      // Helper-module declarations first (in file order), then the story file's.
      const ordered = [...c.statements.values()].sort((a, b) => Number(a.file === file) - Number(b.file === file) || a.file.localeCompare(b.file, 'en') || a.st.pos - b.st.pos);
      const localText = ordered.map(({ file: fl, st }) => {
        const t = st.getText(load(fl).sf).replace(/^export\s+/, '');
        return noSpiesIn(fl, t);
      });
      const argsDecl = param ? [`  const ${param.name.getText(sf)}: ${propsType} = {`, ...argTexts.map((t) => `    ${t.replace(/\n/g, '\n    ')},`), '  };'] : [];
      const snippet = [
        ...lines,
        '',
        ...localText.flatMap((t) => [t, '']),
        `export const ${fnName} = () => {`,
        ...argsDecl,
        ...body.split('\n').map((l) => (l ? `  ${l}` : l)),
        '};',
        '',
      ].join('\n');
      if (snippet.length > MAX_SNIPPET || !shippable(snippet)) {
        why('too long or not shippable');
        continue;
      }
      out.push({ ...record, snippet });
    }
  }
  return out;
};

/** A placeholder value of a printed prop type for a minimal example, or null. */
const placeholderFor = (type, enumMembers) => {
  const t = type.trim();
  if (t === 'string' || t === 'React.ReactNode' || t === 'ReactNode') return '"Text"';
  if (t === 'number') return '0';
  if (t === 'boolean') return 'false';
  const lit = t.match(/^"([^"]*)"(?:\s*\||$)/);
  if (lit) return `"${lit[1]}"`;
  if (/^\(.*\)\s*=>\s*(void|unknown|any)$/.test(t)) return '() => {}';
  if (/\[\]$/.test(t) || /^(?:readonly\s+)?Array</.test(t)) return '[]';
  const member = t.match(/^([A-Z]\w*)\.(\w+)(?:\s*\||$)/);
  if (member) return `${member[1]}.${member[2]}`;
  const enumName = t.match(/^([A-Z]\w*)$/)?.[1];
  if (enumName && enumMembers?.(enumName)) return `${enumName}.${enumMembers(enumName)}`;
  return null;
};

/**
 * A minimal example of a component: its required props with placeholder values (strings, numbers, booleans, string
 * literals, enum members, no-op handlers, empty arrays). null when a required prop's type has no placeholder.
 */
export const minimalExample = (name, propFacts, { index, prefer, enumMembers }) => {
  const required = (propFacts?.props ?? []).filter((p) => p.required && !p.only && p.name !== 'key' && p.name !== 'ref');
  const uses = new Map([[name, { imported: name, type: false }]]);
  const attrs = [];
  let children = null;
  for (const p of required) {
    const v = placeholderFor(p.type, enumMembers);
    if (v === null) return null;
    const enumRef = v.match(/^([A-Z]\w*)\./)?.[1];
    if (enumRef) {
      if (!index.has(enumRef)) return null;
      uses.set(enumRef, { imported: enumRef, type: false });
    }
    if (p.name === 'children') children = v.startsWith('"') ? JSON.parse(v) : `{${v}}`;
    else attrs.push(v.startsWith('"') ? `${p.name}=${v}` : `${p.name}={${v}}`);
  }
  const lines = importLinesFor(uses, index, prefer);
  if (!lines) return null;
  const open = [name, ...attrs].join(' ');
  return [...lines, '', `export const ${name}Example = () => ${children !== null ? `<${open}>${children}</${name}>` : `<${open} />`};`, ''].join('\n');
};
