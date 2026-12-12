import path from 'node:path';
import { applyEdits, declarationOf, lineOf, parse, ts } from '../lib/common.mjs';
import { projectedSubpath } from './dynamic-imports.mjs';

const mockMethods = new Set(['mock', 'doMock', 'unmock', 'doUnmock']);
const jestMethods = new Set([...mockMethods, 'requireActual', 'requireMock']);
const testFile = /\.(?:spec|test)\.[cm]?[jt]sx?$/;
const unwrap = (node) => ts.skipOuterExpressions(node, ts.OuterExpressionKinds.Parentheses);
const staticName = (node) => node && (ts.isIdentifier(node) || ts.isStringLiteral(node)) ? node.text : undefined;
const visit = (node, fn) => {
  fn(node);
  ts.forEachChild(node, (child) => visit(child, fn));
};

const importedNames = (sf, source, name) => new Set(sf.statements.flatMap((stmt) => {
  if (!ts.isImportDeclaration(stmt) || stmt.moduleSpecifier.text !== source || stmt.importClause?.isTypeOnly) return [];
  const bindings = stmt.importClause?.namedBindings;
  return bindings && ts.isNamedImports(bindings)
    ? bindings.elements.filter((part) => !part.isTypeOnly && (part.propertyName ?? part.name).text === name)
      .map((part) => part.name.text)
    : [];
}));

const declaresName = (sf, name) => {
  let local = false;
  visit(sf, (node) => {
    if (node.name && ts.isIdentifier(node.name) && node.name.text === name &&
        (ts.isVariableDeclaration(node) || ts.isBindingElement(node) || ts.isParameter(node) ||
         ts.isImportSpecifier(node) || ts.isImportClause(node) || ts.isNamespaceImport(node) ||
         ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node))) local = true;
  });
  return local;
};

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
  return globalConfigs.get(config) && !declaresName(sf, 'vi');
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
const readFactory = (factory, names, hoisted, exportMap, mockSpecifier) => {
  if (!factory || (!ts.isArrowFunction(factory) && !ts.isFunctionExpression(factory)) ||
      factory.parameters.length > 1 || factory.asteriskToken) return undefined;
  const [parameter] = factory.parameters;
  if (parameter && (!ts.isIdentifier(parameter.name) || parameter.dotDotDotToken || parameter.initializer))
    return undefined;
  let actualSpecifier;
  const isActual = (expr) => {
    const node = expr && unwrap(expr);
    if (!node || !ts.isAwaitExpression(node)) return false;
    const call = unwrap(node.expression);
    if (!ts.isCallExpression(call)) return false;
    const callee = call.expression;
    if (ts.isIdentifier(callee)) return callee.text === parameter?.name.text && call.arguments.length === 0;
    if (!ts.isPropertyAccessExpression(callee) || callee.name.text !== 'importActual' ||
        !ts.isIdentifier(callee.expression) || !names.has(callee.expression.text) ||
        callee.expression.text === parameter?.name.text || call.arguments.length !== 1) return false;
    const [arg] = call.arguments;
    if (!ts.isStringLiteral(arg) || arg.text !== mockSpecifier) return false;
    actualSpecifier = arg;
    return true;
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
  } else if (parameter || actualBinding) return undefined;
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
  return { object, spread, overrides, actualSpecifier };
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
        const spec = node.arguments[0].text;
        const subpath = packageNames.includes(spec) && projectedSubpath(node, exportMap);
        if (subpath) subpaths.add(subpath);
        else follow(spec);
      }
    });
  };
  scan(sf, 0);
  return { root, subpaths };
};

export const rewriteVitestMocks = (sf, { edits, report, packageNames, to, exportMap }) => {
  if (!/\.(?:mock|doMock|unmock|doUnmock|importActual|requireActual|requireMock)\b/.test(sf.text)) return;
  const names = importedNames(sf, 'vitest', 'vi');
  const jestNames = importedNames(sf, '@jest/globals', 'jest');
  if (testFile.test(sf.fileName)) {
    if (!names.size && usesGlobalVitest(sf)) names.add('vi');
    if (sf.text.includes('jest.') && !declaresName(sf, 'jest')) jestNames.add('jest');
  }
  if (!names.size && !jestNames.size) return;
  const hoisted = hoistedProperties(sf, names);
  const actions = [];
  const rootActual = new Set();
  let leaveFile = false;
  const skipMock = (line, reason, detail) => {
    leaveFile = true;
    report.skip(sf.fileName, line, reason, detail);
  };
  // R1 review 29 F1: the spelling must also resolve to the import (or, with no import, to the global): a parameter or
  // local named `vi` / `jest` is not Vitest or Jest.
  const resolvesTo = (identifier, source) => {
    const declaration = declarationOf(sf, identifier);
    return !declaration || (ts.isImportSpecifier(declaration) && declaration.parent.parent.parent.moduleSpecifier.text === source);
  };
  visit(sf, (node) => {
    if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return;
    const { expression, name } = node.expression;
    if (!ts.isIdentifier(expression)) return;
    const isVi = names.has(expression.text) && resolvesTo(expression, 'vitest');
    const isJest = jestNames.has(expression.text) && resolvesTo(expression, '@jest/globals');
    if (!isVi && !isJest) return;
    const [first, factory] = node.arguments;
    const target = first && ts.skipOuterExpressions(first, ts.OuterExpressionKinds.Parentheses);
    const modulePromise = target && ts.isCallExpression(target) && target.expression.kind === ts.SyntaxKind.ImportKeyword;
    const arg = modulePromise ? target.arguments[0] : target;
    if (!arg || !ts.isStringLiteral(arg)) return;
    const owner = packageNames.find((pkg) => arg.text === pkg || arg.text.startsWith(`${pkg}/`));
    if (!owner) return;
    if (modulePromise) {
      if (!isVi || !mockMethods.has(name.text)) return;
      if (arg.text === owner) {
        skipMock(lineOf(sf.text, node.getStart(sf)), 'vitest-root-module-promise',
          `vi.${name.text}(import(${arg.getText(sf)})): migrate the mock and its imports together`);
      } else {
        // An existing subpath mock still conflicts with a split mock for that subpath.
        actions.push({ suffix: arg.text.slice(owner.length) });
      }
      return;
    }
    if (isJest && owner === arg.text && jestMethods.has(name.text)) {
      skipMock(lineOf(sf.text, node.getStart(sf)), 'jest-root-mock',
        `jest.${name.text}: review the mock factory and Jest module resolution`);
    } else if (isVi) {
      if (mockMethods.has(name.text)) actions.push({ node, arg, factory, suffix: arg.text.slice(owner.length), method: name.text });
      if (name.text === 'importActual' && owner === arg.text) rootActual.add(arg);
    }
  });
  const roots = actions.filter((action) => !action.suffix);
  let reached;
  for (const action of roots) {
    const { node, arg, factory, method } = action;
    const line = lineOf(sf.text, node.getStart(sf));
    // vi.doMock is split in place, so each subpath mock keeps its position before the imports it affects.
    if (method !== 'mock' && method !== 'doMock') {
      skipMock(line, 'ordered-vitest-root-mock', `vi.${method}: preserve mock and import ordering`);
      continue;
    }
    if (!ts.isExpressionStatement(node.parent) || (method === 'mock' && node.parent.parent !== sf)) {
      skipMock(line, 'non-top-level-vitest-root-mock', 'review the scope of this mock');
      continue;
    }
    const shape = readFactory(factory, names, hoisted, exportMap, arg.text);
    if (!shape) {
      skipMock(line, 'opaque-vitest-mock-factory', arg.text);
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
      skipMock(line, 'unmapped-vitest-mock-exports', missing.join(', '));
      continue;
    }
    if (leaveFile || roots.length !== 1 || actions.some(({ suffix }) => groups.has(suffix.slice(1)))) {
      skipMock(line, 'conflicting-vitest-mock', arg.text);
      continue;
    }
    reached ??= reachableImports(sf, { packageNames, exportMap });
    if (reached.root) {
      skipMock(line, 'live-root-vitest-mock', arg.text);
      continue;
    }
    if (![...groups.keys()].some((sub) => reached.subpaths.has(sub))) {
      skipMock(line, 'vitest-mock-reachable-only-via-setup-or-unknown', [...groups.keys()].join(', '));
      continue;
    }

    const base = factory.getStart(sf);
    const { object, spread } = shape;
    const last = object.properties.at(-1);
    const tail = sf.text.slice(last.end, object.end - 1);
    const quote = sf.text[arg.getStart(sf)];
    const lines = [...groups].map(([sub, props]) => {
      const target = `${quote}${to}/${sub}${quote}`;
      const kept = spread ? [spread, ...props] : props;
      const actualImports = shape.actualSpecifier ? [shape.actualSpecifier] : [];
      visit(factory, (child) => {
        if (ts.isImportTypeNode(child) && ts.isLiteralTypeNode(child.argument) &&
            ts.isStringLiteral(child.argument.literal) && packageNames.includes(child.argument.literal.text) &&
            !shape.overrides.some((prop) => prop.pos <= child.pos && child.end <= prop.end))
          actualImports.push(child.argument.literal);
      });
      const replaceImports = (text, start, end) => applyEdits(text, actualImports
        .filter((literal) => literal.getStart(sf) >= start && literal.end <= end)
        .map((literal) => ({ start: literal.getStart(sf) - start, end: literal.end - start, text: target })));
      const objectText = '{' + kept.map((prop) =>
        replaceImports(prop.getFullText(sf), prop.getFullStart(), prop.end)).join(',') + tail + '}';
      const before = replaceImports(sf.text.slice(base, object.getStart(sf)), base, object.getStart(sf));
      const after = replaceImports(sf.text.slice(object.end, factory.end), object.end, factory.end);
      return `${node.expression.getText(sf)}(${target}, ${before}${objectText}${after});`;
    });
    const start = node.parent.getStart(sf);
    const indent = sf.text.slice(sf.text.lastIndexOf('\n', start - 1) + 1, start).match(/^\s*$/)?.[0] ?? '';
    edits.push({ start, end: node.parent.end, text: lines.join(`\n${indent}`) });
    if (shape.actualSpecifier) rootActual.delete(shape.actualSpecifier);
    report.count('vitest-root-mocks-rewritten');
    report.count('vitest-mock-subpaths', lines.length);
  }
  for (const arg of rootActual) {
    report.skip(sf.fileName, lineOf(sf.text, arg.getStart(sf)), 'root-vitest-import-actual',
      'identify which real exports are needed before retargeting the import');
  }
  return leaveFile;
};
