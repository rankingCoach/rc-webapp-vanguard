import path from 'node:path';
import { applyEdits, lineOf, parse, ts } from '../lib/common.mjs';

const mockMethods = new Set(['mock', 'doMock', 'unmock', 'doUnmock']);
const testFile = /\.(?:spec|test)\.[cm]?[jt]sx?$/;
const unwrap = (node) => ts.skipOuterExpressions(node, ts.OuterExpressionKinds.Parentheses);
const staticName = (node) => node && (ts.isIdentifier(node) || ts.isStringLiteral(node)) ? node.text : undefined;
const visit = (node, fn) => {
  fn(node);
  ts.forEachChild(node, (child) => visit(child, fn));
};

const vitestNames = (sf) => new Set(sf.statements.flatMap((stmt) => {
  if (!ts.isImportDeclaration(stmt) || stmt.moduleSpecifier.text !== 'vitest') return [];
  const bindings = stmt.importClause?.namedBindings;
  return bindings && ts.isNamedImports(bindings)
    ? bindings.elements.filter((part) => !part.isTypeOnly && (part.propertyName ?? part.name).text === 'vi')
      .map((part) => part.name.text)
    : [];
}));

const globalConfigs = new Map();
const usesGlobalVitest = (sf) => {
  const config = ts.findConfigFile(path.dirname(sf.fileName), ts.sys.fileExists, 'vitest.config.ts');
  if (!config) return false;
  if (!globalConfigs.has(config)) {
    let enabled = false;
    visit(parse(config, ts.sys.readFile(config)), (node) => {
      if (ts.isPropertyAssignment(node) && staticName(node.name) === 'test' && ts.isObjectLiteralExpression(node.initializer)) {
        enabled ||= node.initializer.properties.some((prop) => ts.isPropertyAssignment(prop) &&
          staticName(prop.name) === 'globals' && prop.initializer.kind === ts.SyntaxKind.TrueKeyword);
      }
    });
    globalConfigs.set(config, enabled);
  }
  if (!globalConfigs.get(config)) return false;
  let local = false;
  visit(sf, (node) => {
    if (node.name && ts.isIdentifier(node.name) && node.name.text === 'vi' &&
        (ts.isVariableDeclaration(node) || ts.isBindingElement(node) || ts.isParameter(node) ||
         ts.isImportSpecifier(node) || ts.isImportClause(node) || ts.isNamespaceImport(node) ||
         ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node))) local = true;
  });
  return !local;
};

const hoistedProperties = (sf, names) => {
  const objects = new Map();
  for (const stmt of sf.statements) {
    if (!ts.isVariableStatement(stmt) || !(stmt.declarationList.flags & ts.NodeFlags.Const)) continue;
    for (const binding of stmt.declarationList.declarations) {
      const call = binding.initializer;
      if (!ts.isIdentifier(binding.name) || !call || !ts.isCallExpression(call) ||
          !ts.isPropertyAccessExpression(call.expression) || call.expression.name.text !== 'hoisted' ||
          !ts.isIdentifier(call.expression.expression) || !names.has(call.expression.expression.text)) continue;
      const [fn] = call.arguments;
      if (!fn || !ts.isArrowFunction(fn)) continue;
      const body = fn.body;
      const last = ts.isBlock(body) ? body.statements.at(-1) : undefined;
      const expression = last && ts.isReturnStatement(last) ? last.expression : body;
      const object = expression && unwrap(expression);
      if (!object || !ts.isObjectLiteralExpression(object) ||
          !object.properties.every((prop) => (ts.isPropertyAssignment(prop) || ts.isShorthandPropertyAssignment(prop)) &&
            Boolean(staticName(prop.name)))) continue;
      objects.set(binding.name.text, new Set(object.properties.map((prop) => staticName(prop.name))));
    }
  }
  return objects;
};

const safeMockValue = (node, names, hoisted) => {
  const value = ts.skipOuterExpressions(node);
  if (ts.isIdentifier(value) || ts.isLiteralExpression(value) ||
      [ts.SyntaxKind.TrueKeyword, ts.SyntaxKind.FalseKeyword, ts.SyntaxKind.NullKeyword].includes(value.kind) ||
      ts.isArrowFunction(value) || ts.isFunctionExpression(value)) return true;
  if (ts.isObjectLiteralExpression(value)) return value.properties.every((prop) =>
    Boolean(staticName(prop.name)) && (ts.isShorthandPropertyAssignment(prop) || ts.isMethodDeclaration(prop) ||
      (ts.isPropertyAssignment(prop) && safeMockValue(prop.initializer, names, hoisted))));
  if (ts.isArrayLiteralExpression(value)) return value.elements.every((item) => safeMockValue(item, names, hoisted));
  if (ts.isPropertyAccessExpression(value) && ts.isIdentifier(value.expression))
    return hoisted.get(value.expression.text)?.has(value.name.text);
  if (!ts.isCallExpression(value) || !ts.isPropertyAccessExpression(value.expression)) return false;
  const { expression, name } = value.expression;
  const isSpy = ts.isIdentifier(expression) ? names.has(expression.text) && name.text === 'fn'
    : ts.isCallExpression(expression) && /^mock(?:ReturnValue|Implementation|ResolvedValue|RejectedValue)(?:Once)?$/.test(name.text) &&
      safeMockValue(expression, names, hoisted);
  return isSpy && value.arguments.every((arg) => safeMockValue(arg, names, hoisted));
};

// Only project independent literal overrides and the standard, unmodified Vitest actual spread.
const readFactory = (factory, names, hoisted, exportMap) => {
  if (!factory || (!ts.isArrowFunction(factory) && !ts.isFunctionExpression(factory)) ||
      factory.parameters.length > 1 || factory.asteriskToken) return undefined;
  const [parameter] = factory.parameters;
  if (parameter && (!ts.isIdentifier(parameter.name) || parameter.dotDotDotToken || parameter.initializer))
    return undefined;
  const isActual = (expr) => {
    const node = expr && unwrap(expr);
    if (!node || !ts.isAwaitExpression(node)) return false;
    const call = unwrap(node.expression);
    return ts.isCallExpression(call) && ts.isIdentifier(call.expression) &&
      call.expression.text === parameter?.name.text && call.arguments.length === 0;
  };
  let actualBinding;
  let expression = factory.body;
  if (ts.isBlock(expression)) {
    const statements = expression.statements;
    if (statements.length === 2) {
      const [first] = statements;
      if (!ts.isVariableStatement(first) || first.declarationList.declarations.length !== 1 ||
          !(first.declarationList.flags & ts.NodeFlags.Const)) return undefined;
      const [binding] = first.declarationList.declarations;
      if (!ts.isIdentifier(binding.name) || !isActual(binding.initializer)) return undefined;
      actualBinding = binding.name.text;
    }
    const last = statements.at(-1);
    if (statements.length > 2 || !last || !ts.isReturnStatement(last) || !last.expression) return undefined;
    expression = last.expression;
  }
  const object = unwrap(expression);
  if (!ts.isObjectLiteralExpression(object)) return undefined;
  const first = object.properties[0];
  const spread = first && ts.isSpreadAssignment(first) ? first : undefined;
  if (spread) {
    const operand = unwrap(spread.expression);
    if (actualBinding ? !ts.isIdentifier(operand) || operand.text !== actualBinding : !isActual(operand))
      return undefined;
  } else if (parameter) return undefined;
  const overrides = spread ? object.properties.slice(1) : [...object.properties];
  if (!overrides.length) return undefined;
  for (const prop of overrides) {
    if (!staticName(prop.name) || (!ts.isShorthandPropertyAssignment(prop) &&
        (!ts.isPropertyAssignment(prop) || !safeMockValue(prop.initializer, names, hoisted)))) return undefined;
    let readsActual = false;
    visit(prop, (node) => {
      if (!ts.isIdentifier(node) || (node.text !== actualBinding && node.text !== parameter?.name.text)) return;
      const parent = node.parent;
      if (node.text === actualBinding && ts.isQualifiedName(parent) && parent.left === node &&
          ts.isTypeQueryNode(parent.parent) &&
          exportMap.map.get(parent.right.text) === exportMap.map.get(staticName(prop.name))) return;
      readsActual = true;
    });
    if (readsActual) return undefined;
  }
  return { object, spread, overrides };
};

const projects = new Map();
const projectFor = (file) => {
  const config = ts.findConfigFile(path.dirname(file), ts.sys.fileExists);
  if (projects.has(config)) return projects.get(config);
  const options = (config && ts.getParsedCommandLineOfConfigFile(config, {}, {
    ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => {},
  })?.options) || { moduleResolution: ts.ModuleResolutionKind.Bundler, allowJs: true };
  const cache = ts.createModuleResolutionCache(ts.sys.getCurrentDirectory(), (name) => name, options);
  const project = { options, cache };
  projects.set(config, project);
  return project;
};

// Follow source imports from the spec, without guessing what vitest.setup might load.
const reachableImports = (sf, { packageNames, exportMap }) => {
  const { options, cache } = projectFor(sf.fileName);
  const seen = new Set();
  const subpaths = new Set();
  let root = false;
  const scan = (source, depth) => {
    if (seen.has(source.fileName)) return;
    seen.add(source.fileName);
    const follow = (spec, named) => {
      const owner = packageNames.find((name) => spec === name || spec.startsWith(`${name}/`));
      if (owner) {
        if (spec !== owner) {
          subpaths.add(spec.slice(owner.length + 1));
        } else if (named) {
          for (const element of named.elements) {
            if (element.isTypeOnly) continue;
            const target = exportMap.map.get((element.propertyName ?? element.name).text);
            if (target) subpaths.add(target);
            else root = true;
          }
        } else root = true;
        return;
      }
      if (depth >= 5) return;
      const resolved = ts.resolveModuleName(spec, source.fileName, options, ts.sys, cache).resolvedModule;
      const file = resolved?.resolvedFileName;
      if (file && !seen.has(file) && !resolved.isExternalLibraryImport && !file.endsWith('.d.ts')) {
        const text = ts.sys.readFile(file);
        if (text !== undefined) scan(parse(file, text), depth + 1);
      }
    };
    visit(source, (node) => {
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
        if (!node.moduleSpecifier || !ts.isStringLiteral(node.moduleSpecifier) ||
            (ts.isImportDeclaration(node) ? node.importClause?.isTypeOnly : node.isTypeOnly)) return;
        const binding = ts.isImportDeclaration(node)
          ? !node.importClause?.name && node.importClause?.namedBindings : node.exportClause;
        const named = binding && (ts.isNamedImports(binding) || ts.isNamedExports(binding)) ? binding : undefined;
        if (named?.elements.length && named.elements.every((part) => part.isTypeOnly)) return;
        follow(node.moduleSpecifier.text, named);
      } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword &&
          node.arguments.length === 1 && ts.isStringLiteral(node.arguments[0])) {
        follow(node.arguments[0].text);
      }
    });
  };
  scan(sf, 0);
  return { root, subpaths };
};

export const rewriteVitestMocks = (sf, { edits, report, packageNames, to, exportMap }) => {
  if (!testFile.test(sf.fileName) || !sf.text.includes('.mock')) return;
  const names = vitestNames(sf);
  if (!names.size && usesGlobalVitest(sf)) names.add('vi');
  const hoisted = hoistedProperties(sf, names);
  const actions = [];
  visit(sf, (node) => {
    if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return;
    const { expression, name } = node.expression;
    if (!ts.isIdentifier(expression) || !names.has(expression.text) || !mockMethods.has(name.text)) return;
    const [arg, factory] = node.arguments;
    if (!arg || !ts.isStringLiteral(arg)) return;
    const owner = packageNames.find((pkg) => arg.text === pkg || arg.text.startsWith(`${pkg}/`));
    if (owner) actions.push({ node, arg, factory, suffix: arg.text.slice(owner.length), method: name.text });
  });
  const roots = actions.filter((action) => !action.suffix);
  let reached;
  for (const action of roots) {
    const { node, arg, factory, method } = action;
    if (method !== 'mock' || !ts.isExpressionStatement(node.parent) || node.parent.parent !== sf) continue;
    const line = lineOf(sf.text, node.getStart(sf));
    const shape = readFactory(factory, names, hoisted, exportMap);
    if (!shape) {
      report.skip(sf.fileName, line, 'opaque-vitest-mock-factory', arg.text);
      continue;
    }
    const groups = new Map(), missing = [];
    for (const prop of shape.overrides) {
      const key = staticName(prop.name);
      const sub = exportMap.map.get(key);
      if (!sub || exportMap.ambiguous.has(key)) missing.push(key);
      else groups.set(sub, [...(groups.get(sub) ?? []), prop]);
    }
    if (missing.length) {
      report.skip(sf.fileName, line, 'unmapped-vitest-mock-exports', missing.join(', '));
      continue;
    }
    if (roots.length !== 1 || actions.some(({ suffix }) => groups.has(suffix.slice(1)))) {
      report.skip(sf.fileName, line, 'conflicting-vitest-mock', arg.text);
      continue;
    }
    reached ??= reachableImports(sf, { packageNames, exportMap });
    if (reached.root) {
      report.skip(sf.fileName, line, 'live-root-vitest-mock', arg.text);
      continue;
    }
    if (![...groups.keys()].some((sub) => reached.subpaths.has(sub))) {
      report.skip(sf.fileName, line, 'vitest-mock-reachable-only-via-setup-or-unknown', [...groups.keys()].join(', '));
      continue;
    }

    const base = factory.getStart(sf);
    const { object, spread } = shape;
    const last = object.properties.at(-1);
    const tail = sf.text.slice(last.end, object.end - 1);
    const quote = sf.text[arg.getStart(sf)];
    const identifiers = new Set();
    visit(factory, (node) => { if (ts.isIdentifier(node)) identifiers.add(node.text); });
    let original = 'importOriginal';
    while (identifiers.has(original)) original += '_';
    const lines = [...groups].map(([sub, props]) => {
      const target = `${quote}${to}/${sub}${quote}`;
      const kept = spread ? [spread, ...props] : props;
      const updatedTypes = [];
      visit(factory, (child) => {
        if (ts.isImportTypeNode(child) && ts.isLiteralTypeNode(child.argument) &&
            ts.isStringLiteral(child.argument.literal) && packageNames.includes(child.argument.literal.text) &&
            !shape.overrides.some((prop) => prop.pos <= child.pos && child.end <= prop.end))
          updatedTypes.push(child.argument.literal);
      });
      const replaceTypes = (text, start, end) => applyEdits(text, updatedTypes
        .filter((literal) => literal.getStart(sf) >= start && literal.end <= end)
        .map((literal) => ({ start: literal.getStart(sf) - start, end: literal.end - start, text: target })));
      const actualType = /\.[cm]?tsx?$/.test(sf.fileName) ? `<typeof import(${target})>` : '';
      const supplyActual = spread ? '' : ` ...(await ${original}${actualType}()),`;
      const objectText = '{' + supplyActual + kept.map((prop) =>
        replaceTypes(prop.getFullText(sf), prop.getFullStart(), prop.end)).join(',') + tail + '}';
      let before = replaceTypes(sf.text.slice(base, object.getStart(sf)), base, object.getStart(sf));
      if (!spread) {
        const parameter = factory.parameters.pos - base;
        before = before.slice(0, parameter) + original + before.slice(parameter);
        if (!factory.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.AsyncKeyword)) before = 'async ' + before;
      }
      const after = replaceTypes(sf.text.slice(object.end, factory.end), object.end, factory.end);
      return `${node.expression.getText(sf)}(${target}, ${before}${objectText}${after});`;
    });
    const start = node.parent.getStart(sf);
    const indent = sf.text.slice(sf.text.lastIndexOf('\n', start - 1) + 1, start).match(/^\s*$/)?.[0] ?? '';
    edits.push({ start, end: node.parent.end, text: lines.join(`\n${indent}`) });
    report.count('vitest-root-mocks-rewritten');
    report.count('vitest-mock-subpaths', lines.length);
  }
};
