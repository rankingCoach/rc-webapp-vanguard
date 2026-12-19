/**
 * The package as a strict consumer sees it: one TypeScript program (typescript5) over the shipped declarations, with
 * `strict` on, the package resolved by its own name through package.json `exports` (`types` condition), React from
 * the repository's node_modules. Used by scripts/generate-agent-docs.mjs for prop facts (required props from every
 * declaring file, per-variant props of union props, types under strictNullChecks) and to compile every example it
 * ships, and by scripts/_agent-examples.spec.ts to check the shipped examples.
 *
 * Snippets are in-memory files under <root>/__agent_examples__/ (never written): inside the package, so
 * `@rankingcoach/vanguard/<subpath>` resolves through `exports` exactly as in a host.
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const EXAMPLE_DIR = '__agent_examples__';
export const PKG = '@rankingcoach/vanguard';

/** Specifiers a shipped example may import: the package (root and `exports` subpaths) and React (react, react-dom: peers). */
export const allowedSpecifier = (s) => s === 'react' || s === 'react-dom' || s === PKG || s.startsWith(`${PKG}/`);

export const consumerOptions = (ts) => ({
  strict: true,
  jsx: ts.JsxEmit.ReactJSX,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  target: ts.ScriptTarget.ES2022,
  lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
  types: [],
  skipLibCheck: true,
  noEmit: true,
  esModuleInterop: true,
});

const fileName = (id, i) => `${String(i).padStart(4, '0')}-${String(id).replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 80)}.tsx`;

/**
 * A strict program over the shipped declarations plus `snippets` (Map or entries of id → TSX source). Throws when the
 * build has no declarations. Returns { ts, program, checker, files: Map id → absolute file name, diagnosticsOf(id) }.
 */
export const consumerProgram = ({ root = ROOT, snippets = [], extraFiles = [], oldProgram, overrides = {}, hide = null } = {}) => {
  const ts = require('typescript5');
  const entry = path.join(root, 'dist', 'types', 'index.d.ts');
  if (!fs.existsSync(entry)) throw new Error(`[agent-typecheck] ${path.relative(root, entry)} is missing: build the library first (pnpm run build-lib).`);
  const options = { ...consumerOptions(ts), ...overrides };
  const dir = path.join(root, EXAMPLE_DIR);
  const files = new Map();
  const texts = new Map();
  [...snippets].forEach(([id, code], i) => {
    const f = path.join(dir, fileName(id, i));
    files.set(id, f);
    texts.set(f, code);
  });
  for (const [f, code] of extraFiles) texts.set(path.join(dir, f), code);
  const host = ts.createCompilerHost(options, true);
  const getSourceFile = host.getSourceFile.bind(host);
  const fileExists = host.fileExists.bind(host);
  const readFile = host.readFile.bind(host);
  host.getSourceFile = (f, lang, ...rest) => (texts.has(f) ? ts.createSourceFile(f, texts.get(f), lang, true, f.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS) : getSourceFile(f, lang, ...rest));
  host.fileExists = (f) => texts.has(f) || (!(hide && hide(f)) && fileExists(f));
  // `hide`: paths a host would not have (libCheckFacts), invisible to module resolution.
  if (hide && host.directoryExists) {
    const directoryExists = host.directoryExists.bind(host);
    host.directoryExists = (d) => !hide(d) && directoryExists(d);
  }
  host.readFile = (f) => (texts.has(f) ? texts.get(f) : readFile(f));
  host.writeFile = () => {};
  const program = ts.createProgram([...texts.keys()], options, host, oldProgram);
  const checker = program.getTypeChecker();
  const diagnosticsOf = (id) => {
    const sf = program.getSourceFile(files.get(id));
    if (!sf) return [{ code: 0, line: 0, message: 'not in the program' }];
    const out = [...program.getSyntacticDiagnostics(sf), ...program.getSemanticDiagnostics(sf)].map((d) => ({
      code: d.code,
      line: d.start === undefined ? 0 : sf.getLineAndCharacterOfPosition(d.start).line + 1,
      message: ts.flattenDiagnosticMessageText(d.messageText, ' '),
    }));
    for (const st of sf.statements) {
      const spec = (ts.isImportDeclaration(st) || ts.isExportDeclaration(st)) && st.moduleSpecifier && ts.isStringLiteral(st.moduleSpecifier) ? st.moduleSpecifier.text : null;
      if (spec !== null && !allowedSpecifier(spec)) out.push({ code: 'import', line: sf.getLineAndCharacterOfPosition(st.getStart(sf)).line + 1, message: `imports ${spec}: only ${PKG}, its subpaths, react and react-dom` });
    }
    return out;
  };
  return { ts, program, checker, files, diagnosticsOf, root };
};

/** Compiles every snippet in one program; returns Map id → diagnostics ([] = compiles). */
export const checkSnippets = (snippets, { root = ROOT } = {}) => {
  const p = consumerProgram({ root, snippets });
  return new Map([...p.files.keys()].map((id) => [id, p.diagnosticsOf(id)]));
};

// ---- prop facts --------------------------------------------------------------------------------------------------------

/** `(x) => y` from `((x) => y)`: the parentheses a union with `undefined` needed. */
const unparen = (s) => {
  if (!s.startsWith('(') || !s.endsWith(')')) return s;
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') depth++;
    else if (s[i] === ')') depth--;
    if (depth === 0 && i < s.length - 1) return s;
  }
  return s.slice(1, -1);
};

const PRINT = (ts) => ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseAliasDefinedOutsideCurrentScope;

/** Where a declaration lives, as a host sees it: dist/… of this package, or node_modules/<package>/…. */
const declaredIn = (root, fileName) => {
  const rel = path.relative(root, fileName).split(path.sep).join('/');
  const nm = rel.lastIndexOf('node_modules/');
  if (nm >= 0) {
    const tail = rel.slice(nm + 'node_modules/'.length);
    // pnpm store paths: node_modules/.pnpm/<pkg>@<v>/node_modules/<pkg>/… → node_modules/<pkg>/…
    return `node_modules/${tail}`;
  }
  return rel.startsWith('typescript5/') ? `node_modules/${rel}` : rel;
};

/**
 * Facts of exported members of the package, read through a strict program over `specs` (specifiers, or objects with
 * a `specifier`; default: every public specifier). Returns { program, of(specifier, name), exportsOf(specifier),
 * specifiers }; of() gives { kind: 'component', propsType, variants, props } | { kind: 'function', signatures,
 * params } | { kind: 'value', type }.
 */
export const exportTypes = (specs = null, { root = ROOT } = {}) => {
  const ts = require('typescript5');
  const specifiers = specs ? [...new Set(specs.map((s) => (typeof s === 'string' ? s : s.specifier)))].sort((a, b) => a.localeCompare(b, 'en')) : publicSpecifiers(root);
  const code = specifiers.map((s, i) => `import * as m${i} from '${s}';\nexport { m${i} };`).join('\n');
  const p = consumerProgram({ root, extraFiles: [['__exports__.ts', code]] });
  const { checker, program } = p;
  const sf = program.getSourceFile(path.join(root, EXAMPLE_DIR, '__exports__.ts'));
  const modules = new Map();
  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st)) continue;
    const sym = checker.getSymbolAtLocation(st.moduleSpecifier);
    modules.set(st.moduleSpecifier.text, sym ?? null);
  }
  const print = (t, node) => checker.typeToString(t, node, PRINT(ts)).replace(/\bm\d+\./g, "");
  const resolve = (spec, name) => {
    const mod = modules.get(spec);
    if (!mod) return null;
    let sym = checker.tryGetMemberInModuleExports(name, mod);
    if (!sym) return null;
    if (sym.flags & ts.SymbolFlags.Alias) sym = checker.getAliasedSymbol(sym);
    return sym;
  };
  const docOf = (sym) => ts.displayPartsToString(sym.getDocumentationComment(checker)).replace(/\s+/g, ' ').trim();
  const deprecatedOf = (sym) => sym.getJsDocTags(checker).some((t) => t.name === 'deprecated');
  const isAbsent = (t) => {
    const nn = checker.getNonNullableType(t);
    return Boolean(nn.flags & ts.TypeFlags.Never) || Boolean(t.flags & ts.TypeFlags.Undefined) || Boolean(t.flags & ts.TypeFlags.Never);
  };
  const isUnit = (t) => Boolean(t.flags & (ts.TypeFlags.Literal | ts.TypeFlags.EnumLiteral | ts.TypeFlags.BooleanLiteral | ts.TypeFlags.Undefined | ts.TypeFlags.Null));
  const unitish = (t) => (t.isUnion() ? t.types.every(isUnit) : isUnit(t));
  const typeText = (prop, optional) => {
    const t = checker.getTypeOfSymbol(prop);
    let s = print(t, sf);
    if (optional) s = unparen(s.replace(/ \| undefined$/, ''));
    return s;
  };
  /** Package-declared types (interface, type alias, enum) a printed type names, one level deep: [{ name, text, declaredIn }]. */
  const typesNamedBy = (types, found = new Map()) => {
    const visit = (t, depth) => {
      if (!t || depth > 2) return;
      if (t.isUnion() || t.isIntersection()) return t.types.forEach((x) => visit(x, depth));
      for (const sym of [t.aliasSymbol, t.getSymbol()]) {
        const d = sym?.declarations?.[0];
        if (!d || !(ts.isInterfaceDeclaration(d) || ts.isTypeAliasDeclaration(d) || ts.isEnumDeclaration(d))) continue;
        const file = declaredIn(root, d.getSourceFile().fileName);
        if (!ownDeclaration(file) || found.has(sym.name)) continue;
        found.set(sym.name, { name: sym.name, text: d.getText().replace(/^export\s+/, '').replace(/^declare\s+/, ''), declaredIn: file });
      }
      if (t.aliasTypeArguments) t.aliasTypeArguments.forEach((x) => visit(x, depth + 1));
      if (t.getSymbol()?.name === 'Array' || t.getSymbol()?.name === 'ReadonlyArray') checker.getTypeArguments(t).forEach((x) => visit(x, depth + 1));
    };
    for (const t of types) visit(t, 0);
    return [...found.values()].sort((a, b) => a.name.localeCompare(b.name, 'en'));
  };
  /**
   * For a prop typed `any` through a package type alias: the string literals its declaration names and the aliases
   * that are `any` ({ alias, values, anyFrom }), or null.
   */
  const untypedUnion = (prop) => {
    const d = prop.declarations?.[0];
    if (!d || !d.type || !ts.isTypeReferenceNode(d.type)) return null;
    const values = [];
    const anyFrom = [];
    const seen = new Set();
    const walk = (node) => {
      if (ts.isUnionTypeNode(node)) return node.types.forEach(walk);
      if (ts.isLiteralTypeNode(node) && ts.isStringLiteral(node.literal)) return values.push(node.literal.text);
      if (node.kind === ts.SyntaxKind.AnyKeyword) return;
      if (ts.isTypeReferenceNode(node)) {
        let sym = checker.getSymbolAtLocation(node.typeName);
        if (sym && sym.flags & ts.SymbolFlags.Alias) sym = checker.getAliasedSymbol(sym);
        const ad = sym?.declarations?.find((x) => ts.isTypeAliasDeclaration(x));
        if (!ad || seen.has(sym)) return;
        seen.add(sym);
        if (ad.type.kind === ts.SyntaxKind.AnyKeyword) anyFrom.push(sym.name);
        walk(ad.type);
      }
    };
    walk(d.type);
    return values.length || anyFrom.length ? { alias: d.type.typeName.getText(), values: [...new Set(values)], anyFrom } : null;
  };
  const propsOfType = (type) => {
    const members = type.isUnion() ? type.types : [type];
    const perMember = members.map((m) => {
      const map = new Map();
      for (const prop of checker.getPropertiesOfType(m)) {
        const t = checker.getTypeOfSymbol(prop);
        if (isAbsent(t)) continue;
        const decl = prop.declarations?.[0];
        map.set(prop.name, {
          sym: prop,
          t,
          required: !(prop.flags & ts.SymbolFlags.Optional),
          declaredIn: decl ? declaredIn(root, decl.getSourceFile().fileName) : null,
        });
      }
      return map;
    });
    // Discriminant: a prop every member has, whose types are units (literals, enum members) and differ.
    let variantLabels = null;
    if (members.length > 1) {
      const common = [...perMember[0].keys()].filter((k) => perMember.every((m) => m.has(k)));
      const disc = common.find((k) => perMember.every((m) => unitish(m.get(k).t)) && new Set(perMember.map((m) => print(m.get(k).t, sf))).size === members.length);
      variantLabels = perMember.map((m, i) => {
        if (!disc) return `variant ${i + 1}`;
        const e = m.get(disc);
        const t = print(e.t, sf).replace(/ \| undefined$/, '');
        const single = !e.t.isUnion() || e.t.types.filter((x) => !(x.flags & ts.TypeFlags.Undefined)).length === 1;
        return single ? `${disc}={${t}}` : `${disc} one of ${t}${e.required ? '' : ' (or unset)'}`;
      });
    }
    const names = [...new Set(perMember.flatMap((m) => [...m.keys()]))].sort((a, b) => a.localeCompare(b, 'en'));
    const props = names.map((name) => {
      const where = perMember.map((m, i) => [m.get(name), i]).filter(([e]) => e);
      const first = where[0][0];
      const types = [...new Set(where.map(([e]) => typeText(e.sym, !e.required)))];
      const inAll = where.length === members.length;
      return {
        name,
        type: types.join(' | '),
        // Required: in every variant that has it (a prop of one variant is required there, see `only`).
        required: where.every(([e]) => e.required),
        declaredIn: first.declaredIn,
        ...(docOf(first.sym) ? { description: docOf(first.sym) } : {}),
        ...(first.t.flags & ts.TypeFlags.Any && untypedUnion(first.sym) ? { untyped: untypedUnion(first.sym) } : {}),
        ...(deprecatedOf(first.sym) ? { deprecated: true } : {}),
        ...(!inAll && variantLabels ? { only: where.map(([, i]) => variantLabels[i]) } : {}),
        ...(inAll && variantLabels && where.some(([e]) => e.required) && !where.every(([e]) => e.required)
          ? { requiredIn: where.filter(([e]) => e.required).map(([, i]) => variantLabels[i]) }
          : {}),
      };
    });
    // Types named by the props a reader is shown (declared by the package): their declarations.
    // The declared type nodes too: `shape?: ButtonShape` and `checked?: LoadingBoolean | null` lose the alias in the
    // checked type (an optional or `| null` union of literals), the node keeps it.
    const declaredTypes = (sym) => {
      const out = [];
      const walk = (node) => {
        if (!node) return;
        if (ts.isUnionTypeNode(node) || ts.isIntersectionTypeNode(node)) return node.types.forEach(walk);
        if (ts.isParenthesizedTypeNode(node)) return walk(node.type);
        if (!ts.isTypeReferenceNode(node)) return;
        // the alias itself: a union of literals is interned, so its type may carry another alias's name
        let sym = checker.getSymbolAtLocation(node.typeName);
        if (sym && sym.flags & ts.SymbolFlags.Alias) sym = checker.getAliasedSymbol(sym);
        if (sym) out.push({ aliasSymbol: sym, isUnion: () => false, isIntersection: () => false, getSymbol: () => undefined });
      };
      walk(sym.declarations?.[0]?.type);
      return out;
    };
    const shownTypes = perMember.flatMap((m) => [...m].filter(([, e]) => e.declaredIn?.startsWith('dist/') || e.required).flatMap(([, e]) => [e.t, ...declaredTypes(e.sym)]));
    return { variants: variantLabels, props, types: typesNamedBy(shownTypes) };
  };
  const of = (spec, name) => {
    const sym = resolve(spec, name);
    if (!sym) return null;
    const t = checker.getTypeOfSymbol(sym);
    const calls = t.getCallSignatures();
    const ctors = t.getConstructSignatures();
    const decl = sym.declarations?.[0];
    const base = { declaredIn: decl ? declaredIn(root, decl.getSourceFile().fileName) : null };
    if (sym.flags & ts.SymbolFlags.Enum) {
      const members = [...(sym.exports?.values() ?? [])].map((m) => {
        const v = m.valueDeclaration ? checker.getConstantValue(m.valueDeclaration) : undefined;
        return { name: m.name, ...(v !== undefined ? { value: v } : {}) };
      });
      return { ...base, kind: 'enum', members };
    }
    if (/^[A-Z]/.test(name) && (calls.length || ctors.length)) {
      const sig = (calls.length ? calls : ctors)[0];
      const param = sig.parameters[0];
      if (param) {
        const pt = checker.getTypeOfSymbol(param);
        return { ...base, kind: 'component', propsType: print(pt, sf), ...propsOfType(pt) };
      }
      return { ...base, kind: 'component', propsType: '{}', variants: null, props: [] };
    }
    if (calls.length) {
      const sig = calls[0];
      const params = sig.parameters.map((prm) => {
        const d = prm.valueDeclaration;
        const optional = Boolean(d && ts.isParameter(d) && (d.questionToken || d.initializer));
        return { name: prm.name, type: print(checker.getTypeOfSymbol(prm), sf).replace(optional ? / \| undefined$/ : /$^/, ''), ...(optional ? { optional: true } : {}) };
      });
      // The first parameter's members when it is an options object declared by the package (a hook's options).
      const first = sig.parameters[0] ? checker.getTypeOfSymbol(sig.parameters[0]) : null;
      const firstDecl = first?.getSymbol()?.declarations?.[0] ?? first?.aliasSymbol?.declarations?.[0];
      const options =
        first && firstDecl && declaredIn(root, firstDecl.getSourceFile().fileName).startsWith('dist/') && !first.getCallSignatures().length && checker.getPropertiesOfType(first).length
          ? propsOfType(first)
          : null;
      const fnTypes = typesNamedBy([...sig.parameters.map((prm) => checker.getTypeOfSymbol(prm)), sig.getReturnType()]);
      return {
        ...base,
        kind: 'function',
        ...(fnTypes.length ? { types: fnTypes } : {}),
        signatures: calls.map((x) => checker.signatureToString(x, sf, PRINT(ts)).replace(/\bm\d+\./g, '')),
        params,
        ...(options ? { options } : {}),
      };
    }
    // An object value (a service such as snackbarService): its members, methods with their signatures.
    const members = checker
      .getPropertiesOfType(t)
      .filter((m) => !m.name.startsWith('_') && !m.name.startsWith('#') && !(m.valueDeclaration && ts.getCombinedModifierFlags(m.valueDeclaration) & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected)))
      .map((m) => {
        const mt = checker.getTypeOfSymbol(m);
        const sigs = mt.getCallSignatures();
        const doc = docOf(m);
        return {
          name: m.name,
          ...(sigs.length ? { signatures: sigs.map((x) => checker.signatureToString(x, sf, PRINT(ts)).replace(/\bm\d+\./g, '')) } : { type: print(mt, sf) }),
          ...(doc ? { description: doc } : {}),
          ...(deprecatedOf(m) ? { deprecated: true } : {}),
        };
      });
    const valueTypes = typesNamedBy(
      checker.getPropertiesOfType(t).flatMap((m) => {
        const mt = checker.getTypeOfSymbol(m);
        return mt.getCallSignatures().flatMap((x) => [...x.parameters.map((prm) => checker.getTypeOfSymbol(prm)), x.getReturnType()]);
      }),
    );
    return { ...base, kind: 'value', type: print(t, sf), ...(members.length && !(t.flags & ts.TypeFlags.StringLike) ? { members } : {}), ...(valueTypes.length ? { types: valueTypes } : {}) };
  };
  /** Names a specifier exports, with whether each is a value (else type-only). */
  const exportsOf = (spec) => {
    const mod = modules.get(spec);
    if (!mod) return [];
    return checker.getExportsOfModule(mod).map((e) => {
      const target = e.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(e) : e;
      return { name: e.name, value: Boolean(target.flags & ts.SymbolFlags.Value) };
    });
  };
  return { program: p, of, exportsOf, specifiers };
};

/** The package's public specifiers with types: package.json `exports` keys whose entry has a `types` target. */
export const publicSpecifiers = (root = ROOT) => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  return Object.entries(pkg.exports ?? {})
    .filter(([, v]) => v && typeof v === 'object' && v.types)
    .map(([k]) => (k === '.' ? PKG : `${PKG}/${k.slice(2)}`))
    .sort((a, b) => a.localeCompare(b, 'en'));
};

/**
 * Name → the public specifiers that export it, from the strict program (`exportTypes` over publicSpecifiers):
 * Map name → [{ specifier, value }].
 */
export const publicIndex = (facts) => {
  const index = new Map();
  for (const spec of facts.specifiers) {
    for (const e of facts.exportsOf(spec)) {
      if (!index.has(e.name)) index.set(e.name, []);
      index.get(e.name).push({ specifier: spec, value: e.value });
    }
  }
  return index;
};

/** A file of Vanguard's own declarations (not the vendored MUI types, not node_modules). */
export const ownDeclaration = (file) => Boolean(file?.startsWith('dist/')) && !/\/_vendor\/|\/mui-legacy-props\.d\.ts$/.test(file);

/** Where a group of summarised props comes from, for a reader. */
export const declarationKind = (file) =>
  /@types\/react\//.test(file ?? '') ? 'React and DOM attributes' : /_vendor\/|mui-legacy-props|@mui\//.test(file ?? '') ? 'MUI props' : 'props';

/**
 * Props split for a reader: `listed` = every prop the package's declarations declare (its own and the vendored MUI
 * ones), every required prop and every prop of one variant, wherever declared; `summarised` = the other props
 * (optional, declared in node_modules, e.g. React's DOM attributes) grouped by declaring file:
 * [{ file, kind, count, names }].
 */
export const propsDigest = (facts) => {
  const props = facts?.props ?? [];
  const listed = props.filter((p) => p.declaredIn?.startsWith('dist/') || p.required || p.only || p.requiredIn);
  const groups = new Map();
  for (const p of props) {
    if (listed.includes(p)) continue;
    const file = p.declaredIn ?? 'unknown';
    if (!groups.has(file)) groups.set(file, []);
    groups.get(file).push(p.name);
  }
  const summarised = [...groups]
    .sort(([a], [b]) => a.localeCompare(b, 'en'))
    .map(([file, names]) => ({ file, kind: declarationKind(file), count: names.length, names }));
  return { listed, summarised };
};

const packageNameOf = (spec) => (spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]);
const packageOfFile = (file) => {
  const m = file.match(/node_modules\/((?:@[^/]+\/)?[^/]+)\//g);
  return m ? m[m.length - 1].replace(/^node_modules\//, '').replace(/\/$/, '') : null;
};
const readPkg = (dir) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  } catch {
    return null;
  }
};

/**
 * What the shipped declarations need that the package does not declare (A1e addendum): for each public specifier,
 * the packages its reachable declarations import (`import`, `export … from`, `import('…')`, `/// <reference types>`)
 * or whose global namespace they name (`google.maps.LatLng` → @types/google.maps), that are neither the package's
 * dependencies or peer dependencies nor installed with one of them (`csstype` comes with `@types/react`). Then, as a
 * host without those packages, the declaration errors `skipLibCheck: false` reports: the packages are hidden from the
 * program and the diagnostics of the package's own declaration files counted.
 *
 *   libCheckFacts({ root, specifiers }) → { [specifier]: { needs: [{ package, via, names, globals }], errors,
 *     installedErrors } }   (`installedErrors`: the same count with every package of this checkout installed)
 */
export const libCheckFacts = ({ root = ROOT, specifiers = [PKG] } = {}) => {
  const ts = require('typescript5');
  const pkg = readPkg(root) ?? {};
  const declared = new Set([pkg.name, ...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.peerDependencies ?? {})]);
  // Installed with a declared package (its own dependencies, and those of its @types package).
  const comesWith = new Set();
  for (const d of declared) {
    for (const dir of [path.join(root, 'node_modules', d), path.join(root, 'node_modules', '@types', d.replace(/^@/, '').replace('/', '__'))]) {
      const p = readPkg(dir);
      for (const k of Object.keys({ ...(p?.dependencies ?? {}), ...(p?.peerDependencies ?? {}) })) comesWith.add(k);
    }
    comesWith.add(`@types/${d.replace(/^@/, '').replace('/', '__')}`);
  }
  const allowed = (name) => declared.has(name) || comesWith.has(name) || name.startsWith('node:');
  const distRoot = `${path.join(root, 'dist')}${path.sep}`;
  const out = {};
  for (const spec of specifiers) {
    const snippet = [['x', `import * as m from '${spec}';\nexport { m };\n`]];
    const { program, checker } = consumerProgram({ root, snippets: snippet, overrides: { skipLibCheck: false } });
    let installedErrors = 0;
    for (const sf of program.getSourceFiles()) if (sf.fileName.startsWith(distRoot)) installedErrors += program.getSemanticDiagnostics(sf).length;
    const needs = new Map();
    const add = (name, via, what) => {
      if (allowed(name)) return;
      if (!needs.has(name)) needs.set(name, { package: name, via, names: new Set(), globals: new Set() });
      if (what) needs.get(name).names.add(what);
      if (what && via === 'namespace') needs.get(name).globals.add(what);
    };
    for (const sf of program.getSourceFiles()) {
      if (!sf.fileName.startsWith(distRoot)) continue;
      const walk = (node) => {
        let s = null;
        if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) s = node.moduleSpecifier.text;
        else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) s = node.argument.literal.text;
        if (s && !s.startsWith('.')) add(packageNameOf(s), 'import', s);
        if (ts.isQualifiedName(node) && ts.isIdentifier(node.left)) {
          const sym = checker.getSymbolAtLocation(node.left);
          const file = sym?.declarations?.[0]?.getSourceFile().fileName ?? '';
          const owner = file.includes('node_modules') && !sym.declarations.some((d) => ts.isImportSpecifier(d) || ts.isNamespaceImport(d) || ts.isImportClause(d)) ? packageOfFile(file) : null;
          if (owner) add(owner, 'namespace', node.left.text);
        }
        ts.forEachChild(node, walk);
      };
      walk(sf);
      for (const r of sf.typeReferenceDirectives) add(`@types/${r.fileName}`, 'import', r.fileName);
    }
    // The same program in a host without them.
    const hidden = [...needs.keys()];
    const hide = (f) => hidden.some((n) => f.includes(`${path.sep}node_modules${path.sep}${n}${path.sep}`) || f.endsWith(`${path.sep}node_modules${path.sep}${n}`));
    const bare = consumerProgram({ root, snippets: snippet, overrides: { skipLibCheck: false }, hide });
    let errors = 0;
    for (const sf of bare.program.getSourceFiles()) if (sf.fileName.startsWith(distRoot)) errors += bare.program.getSemanticDiagnostics(sf).length;
    out[spec] = {
      needs: [...needs.values()].map((n) => ({ ...n, names: [...n.names].sort(), globals: [...n.globals].sort() })).sort((a, b) => a.package.localeCompare(b.package, 'en')),
      errors,
      installedErrors,
    };
  }
  return out;
};
