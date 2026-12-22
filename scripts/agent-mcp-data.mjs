/**
 * Builds the data of the Vanguard MCP server (docs/mcp/vanguard-mcp.json), written by scripts/generate-agent-docs.mjs
 * on every library build and served by `vanguard mcp` (scripts/vanguard-mcp.mjs) from the installed package, so the
 * server always answers for the installed version.
 *
 * Per root export: metadata (src/exports-meta), tier and import lines (scripts/agent-surface.mjs), props as a strict
 * consumer sees them in the shipped declarations (scripts/agent-typecheck.mjs: every required prop wherever declared,
 * per-variant props of a union, types under strictNullChecks), the declaration file and, for hooks and helpers, the
 * signature as declared in dist/types, enum members, the members of a service object, and the stories of a
 * component's own folder with the stand-alone example of each story that compiles (scripts/agent-examples.mjs). A
 * story with neither source nor example is not listed. A field whose source does not exist is left out.
 * Deterministic: sorted, no timestamps, no absolute paths.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

import { exportFacts } from './agent-surface.mjs';
import { propsDigest } from './agent-typecheck.mjs';

const require = createRequire(import.meta.url);

export const MCP_DATA_FILE = 'vanguard-mcp.json';
export const MCP_DATA_FORMAT = 1;

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const INTERNAL_HOST_RE = /\b[a-z0-9.-]*rankingcoach\.(?:com|de|net|io|local)\b/i;
const ABS_PATH_RE = /(?:\/Users\/|\/home\/|[A-Z]:\\)/;
const SRC_RE = /\bsrc\//;

/** Clean for shipping: no absolute import() prefixes, no local paths. */
const cleanType = (t) => (t || '').replace(/import\("[^"]*"\)\./g, '').replace(/\s+/g, ' ').trim();
const shippable = (text) => !EMAIL_RE.test(text) && !INTERNAL_HOST_RE.test(text) && !ABS_PATH_RE.test(text) && !SRC_RE.test(text);

/** "Button" → "button", "AIOrb" → "a-i-orb": the id scheme of the earlier MCP data (kept for its callers). */
export const normalizeId = (name) =>
  name.replace(/([A-Z])/g, (_, c, offset) => (offset > 0 ? `-${c.toLowerCase()}` : c.toLowerCase())).toLowerCase();

const dependentTypesOf = (record) => {
  const out = {};
  for (const [name, ref] of Object.entries(record.referencedTypes ?? {}).sort(([a], [b]) => a.localeCompare(b, 'en'))) {
    const text = cleanType(ref.snippet);
    if (!text || !shippable(text)) continue;
    const kind = /\benum\b/.test(text) ? 'enum' : /\binterface\b/.test(text) ? 'interface' : 'type';
    out[name] = { kind, text };
  }
  return Object.keys(out).length ? out : undefined;
};

/**
 * Props of a component from its strict facts (agent-typecheck exportTypes().of): the listed ones in full, the rest
 * (optional, declared in node_modules) as counts per declaring file. `raw`: the props interface as written in source.
 */
const propsOf = (record, pf) => {
  const { listed, summarised } = propsDigest(pf);
  const fields = listed.map((p) => ({
    name: p.name,
    type: p.type,
    required: p.required,
    optional: !p.required,
    ...(p.description ? { description: p.description } : {}),
    ...(p.deprecated ? { deprecated: true } : {}),
    ...(p.only ? { only: p.only } : {}),
    ...(p.requiredIn ? { requiredIn: p.requiredIn } : {}),
    ...(p.untyped ? { untyped: p.untyped } : {}),
    declaredIn: p.declaredIn,
  }));
  const raw = cleanType(record.props);
  return {
    ...(pf?.propsType ? { propsType: pf.propsType } : {}),
    ...(pf?.variants ? { variants: pf.variants } : {}),
    fields,
    ...(summarised.length ? { inherited: summarised.map(({ file, kind, count }) => ({ file, kind, count })) } : {}),
    ...(raw && shippable(raw) ? { raw } : {}),
    ...(pf?.types?.length ? { types: pf.types } : {}),
    ...(dependentTypesOf(record) ? { dependentTypes: dependentTypesOf(record) } : {}),
  };
};

/**
 * The declaration of `name` in the shipped types: follows `export { … } from` and `export * from` from the entry's
 * declaration file to the file that declares it. Returns { file, text, parameters, returnType } or null.
 */
export const declarationOf = (name, startFile, distDir) => {
  if (!startFile || !distDir) return null;
  const ts = require('typescript5');
  const seen = new Set();
  const params = (sf, list) =>
    list.map((p) => ({ name: p.name.getText(sf), type: p.type ? p.type.getText(sf) : 'any', ...(p.questionToken || p.initializer ? { optional: true } : {}) }));
  const visit = (abs, wanted) => {
    const key = `${abs}#${wanted}`;
    if (seen.has(key) || !fs.existsSync(abs)) return null;
    seen.add(key);
    const text = fs.readFileSync(abs, 'utf8');
    const sf = ts.createSourceFile(abs, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    for (const st of sf.statements) {
      if (!st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
      if (ts.isFunctionDeclaration(st) && st.name?.text === wanted)
        return { abs, text: st.getText(sf), parameters: params(sf, st.parameters), ...(st.type ? { returnType: st.type.getText(sf) } : {}) };
      if (ts.isVariableStatement(st)) {
        for (const d of st.declarationList.declarations) {
          if (!ts.isIdentifier(d.name) || d.name.text !== wanted) continue;
          const fn = d.type && ts.isFunctionTypeNode(d.type) ? d.type : null;
          return { abs, text: st.getText(sf), ...(fn ? { parameters: params(sf, fn.parameters), returnType: fn.type.getText(sf) } : {}) };
        }
      }
      if ((ts.isClassDeclaration(st) || ts.isEnumDeclaration(st)) && st.name?.text === wanted) return { abs, text: st.getText(sf) };
    }
    for (const st of sf.statements) {
      if (!ts.isExportDeclaration(st) || !st.moduleSpecifier || !ts.isStringLiteral(st.moduleSpecifier)) continue;
      const names = st.exportClause && ts.isNamedExports(st.exportClause) ? st.exportClause.elements : null;
      let target = wanted;
      if (names) {
        const hit = names.find((e) => e.name.text === wanted);
        if (!hit) continue;
        target = hit.propertyName?.text ?? wanted;
      }
      const base = path.resolve(path.dirname(abs), st.moduleSpecifier.text.replace(/\.(js|tsx?)$/, ''));
      for (const f of [`${base}.d.ts`, path.join(base, 'index.d.ts')]) {
        const found = visit(f, target);
        if (found) return found;
      }
    }
    return null;
  };
  const found = visit(path.join(distDir, startFile.replace(/^dist\//, '')), name);
  if (!found) return null;
  const { abs, ...rest } = found;
  return { file: `dist/${path.relative(distDir, abs).split(path.sep).join('/')}`, ...rest };
};

/**
 * The MCP data. `records`: generate-exports-props records of the documented root exports (with `statics`); `kindOf`:
 * the generator's kind function; `loadMeta(name)`: exports-meta of a name; `facts`: packageFacts; `typeFacts`: Map
 * name → strict facts (agent-typecheck); `examples`: Map name → { stories, minimal } (stories with `code` and/or a
 * compiled `example`, and `playRange`, where the `play` member is in `code`, for a story that has one; `minimal`: a
 * compiled example from the required props, when no story gave one).
 */
export const buildMcpData = ({ records, kindOf, loadMeta, facts, typeFacts = new Map(), examples = new Map() }) => {
  const byId = new Map(records.map((r) => [normalizeId(r.name), r.name]));
  const components = [];
  const hooks = [];
  const helpers = [];
  for (const r of records) {
    const meta = loadMeta(r.name) ?? {};
    const kind = kindOf(r);
    const ef = exportFacts(r.name, facts);
    const decl = ef.declaration ? declarationOf(r.name, ef.declaration, facts.distDir) : null;
    const recommendations = (meta.recommendations ?? [])
      .map((x) => (typeof x === 'string' ? { reason: x } : x))
      .filter((x) => x?.reason)
      .map((x) => {
        if (!x.id) return { reason: x.reason };
        const target = byId.get(String(x.id).replace(/^[a-z]+:/, ''));
        return target ? { id: x.id, target, reason: x.reason } : null;
      })
      .filter(Boolean);
    const common = {
      name: r.name,
      summary: meta.summary,
      keywords: meta.keywords ?? [],
      tags: meta.tags ?? [],
      ...(ef.tier ? { tier: ef.tier } : {}),
      ...(ef.shared ? { shared: ef.shared } : {}),
      import: ef.import,
      source: decl?.file ? { path: decl.file } : ef.declaration ? { path: ef.declaration } : {},
    };
    const tf = typeFacts.get(r.name) ?? null;
    if (kind === 'component' || kind === 'parts') {
      const ex = examples.get(r.name) ?? { stories: [] };
      const stories = ex.stories
        .filter((x) => x.code || x.example)
        .map(({ name, id, code, playRange, example }) => ({ name, id, ...(code ? { code, ...(playRange ? { playRange } : {}) } : {}), ...(example ? { example } : {}) }));
      components.push({
        id: `component:${normalizeId(r.name)}`,
        kind: 'component',
        ...common,
        ...(kind === 'parts' ? { parts: r.statics } : r.statics ? { parts: r.statics } : {}),
        category: r.from.includes('/common/') ? 'common' : 'core',
        props: kind === 'parts' && tf?.kind !== 'component' ? { fields: [] } : propsOf(r, tf),
        stories,
        ...(ex.minimal ? { minimalExample: ex.minimal } : {}),
        storyCount: stories.length,
        hasStorybook: stories.length > 0,
        recommendations,
        page: `docs/components/${r.name}.md`,
      });
    } else {
      const item = {
        id: `${kind}:${normalizeId(r.name)}`,
        kind,
        ...common,
        ...(decl
          ? { signature: { name: r.name, ...(decl.parameters ? { parameters: decl.parameters } : {}), ...(decl.returnType ? { returnType: decl.returnType } : {}), raw: decl.text } }
          : {}),
        ...(tf?.kind === 'function' ? { signatures: tf.signatures, ...(tf.options ? { options: propsOf({}, tf.options) } : {}) } : {}),
        ...(tf?.kind === 'enum' ? { members: tf.members } : {}),
        ...(tf?.kind === 'value' && tf.members ? { api: tf.members } : {}),
        ...(tf?.types?.length ? { types: tf.types } : {}),
        ...(dependentTypesOf(r) ? { dependentTypes: dependentTypesOf(r) } : {}),
        recommendations,
        page: `docs/components/${r.name}.md`,
      };
      (kind === 'hook' ? hooks : helpers).push(item);
    }
  }
  const byName = (a, b) => a.name.localeCompare(b.name, 'en');
  return {
    format: MCP_DATA_FORMAT,
    generator: 'scripts/generate-agent-docs.mjs',
    package: facts.name,
    version: facts.version,
    components: components.sort(byName),
    hooks: hooks.sort(byName),
    helpers: helpers.sort(byName),
  };
};
