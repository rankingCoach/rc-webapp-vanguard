/**
 * Codemod `controlled-props` (5.0 gap G2): 4.x controlled props and callbacks → the ui-sdk names of 5.0, per
 * ./rules.mjs. Old names are removed in 5.0 (owner D8), so every site must move; what the codemod cannot
 * prove it leaves untouched and lists.
 *
 * Per JSX element of a component imported from Vanguard (root or subpath, any local alias):
 *   1. prop renames (`isOpen` → `open`, Switch `value` → `checked`, …);
 *   2. callbacks:
 *      - inline arrow functions are rewritten in place: `(e) => set(e.target.value)` → `(value) => set(value)`;
 *        extra old arguments come from the new details (`(e, opt) => …` → `(value, { option: opt }) => …`);
 *      - any other expression gets an adapter that calls it with the old arguments:
 *        `onChange={h}` → `onValueChange={(value, details) => h(details.event, value)}`;
 *      - open-family close callbacks run only on close: `onClose={h}` → `onOpenChange={(open, details) => { if (!open) h(…); }}`.
 *   Left untouched and listed: elements with `{...spread}` props, callbacks whose old argument has no 5.0
 *   equivalent but is used, both old and new prop present, non-expression values.
 *   Changed but flagged: the handler reads the old React event beyond `event.target.<value|checked>` (5.0 hands
 *   the native DOM event), or reads a MUI reason string (5.0 reports ui-sdk reasons).
 */
import { applyEdits, DEFAULT_PACKAGE_NAMES, lineOf, parse, ts } from '../lib/common.mjs';
import { EXCLUDED, RULES_BY_COMPONENT } from './rules.mjs';
import { migrateMockFactories } from './mock-factories.mjs';

const isVanguardImport = (spec, packageNames) =>
  packageNames.some((p) => spec === p || (spec.startsWith(`${p}/`) && !spec.startsWith(`${p}/dist/`)));

/** Local JSX tag name → exported Vanguard name, for imports from the root or a subpath. */
const vanguardImports = (sf, packageNames) => {
  const locals = new Map();
  for (const stmt of sf.statements) {
    if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteral(stmt.moduleSpecifier)) continue;
    if (!isVanguardImport(stmt.moduleSpecifier.text, packageNames)) continue;
    const bindings = stmt.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings) || stmt.importClause.isTypeOnly) continue;
    for (const el of bindings.elements) {
      if (el.isTypeOnly) continue;
      locals.set(el.name.text, (el.propertyName ?? el.name).text);
    }
  }
  return locals;
};

const firstParamName = (handler) => {
  if (handler.open) return 'open';
  return (
    { onCheckedChange: 'checked', onPressedChange: 'pressed', onPageChange: 'page', onExpandedChange: 'expanded' }[
      handler.to
    ] ?? 'value'
  );
};

// Most rewrites only need lexical symbols. Use the consumer project for facts that depend on imports.
const checkerFor = (sf) =>
  ts.createProgram([sf.fileName], { noLib: true, noResolve: true, types: [], allowJs: true, jsx: ts.JsxEmit.Preserve, strictNullChecks: true }, {
    getSourceFile: (name) => (name === sf.fileName ? sf : undefined),
    getDefaultLibFileName: () => '',
    writeFile: () => {},
    getCurrentDirectory: () => ts.sys.getCurrentDirectory(),
    getCanonicalFileName: (name) => name,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n',
    fileExists: (name) => name === sf.fileName,
    readFile: (name) => (name === sf.fileName ? sf.text : undefined),
  }).getTypeChecker();

const projectLookup = (tsconfig) => {
  const config = tsconfig && ts.getParsedCommandLineOfConfigFile(tsconfig, { strictNullChecks: true }, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: () => {},
  });
  // Capture the source before writes so dry runs and write runs analyze the same inputs.
  const program = config && ts.createProgram(config.fileNames, config.options);
  return (expr, sf) => {
    const source = program?.getSourceFile(sf.fileName);
    if (!source || source.text !== sf.text) return undefined;
    const checker = program.getTypeChecker();
    const start = expr.getStart(sf);
    let node = ts.getTokenAtPosition(source, start);
    while (node && (node.kind !== expr.kind || node.getStart(source) !== start || node.end !== expr.end))
      node = node.parent;
    return node && { node, checker };
  };
};

/** Identifier references to this binding, including shorthand object values. */
const referencesTo = (node, binding, checker) => {
  const symbol = checker.getSymbolAtLocation(binding);
  const refs = [];
  if (!symbol) return refs;
  const visit = (n) => {
    if (ts.isIdentifier(n) && n.text === binding.text) {
      let resolved = checker.getSymbolAtLocation(n);
      if (ts.isShorthandPropertyAssignment(n.parent) && n.parent.name === n)
        resolved = checker.getShorthandAssignmentValueSymbol(n.parent);
      if (ts.isExportSpecifier(n.parent) && (n.parent.propertyName ?? n.parent.name) === n)
        resolved = checker.getExportSpecifierLocalTargetSymbol(n.parent);
      if (resolved === symbol) refs.push(n);
    }
    ts.forEachChild(n, visit);
  };
  visit(node);
  return refs;
};

/** `p.target.<key>` around a reference, or null. */
const targetAccess = (ref, key) => {
  const a = ref.parent;
  if (!ts.isPropertyAccessExpression(a) || a.expression !== ref ||
      (a.name.text !== 'target' && a.name.text !== 'currentTarget')) return null;
  const b = a.parent;
  if (!ts.isPropertyAccessExpression(b) || b.expression !== a || b.name.text !== key) return null;
  return b;
};

/** `p.<key>` around a reference, or null. */
const memberAccess = (ref, key) => {
  const a = ref.parent;
  return ts.isPropertyAccessExpression(a) && a.expression === ref && a.name.text === key ? a : null;
};

const hasParameterDefault = (node) => {
  if ((ts.isParameter(node) || ts.isBindingElement(node)) && node.initializer) return true;
  return ts.isBindingPattern(node.name) && node.name.elements.some(
    (element) => ts.isBindingElement(element) && hasParameterDefault(element),
  );
};

/** Match only a target alias whose uses are direct checked reads in this invocation. */
const deferredTargetRead = (fn, ref) => {
  const loops = [];
  for (let parent = ref.parent; parent !== fn; parent = parent.parent) {
    if (ts.isFunctionLike(parent)) return true;
    if (ts.isIterationStatement(parent, false)) loops.push(parent);
  }
  const readStart = ref.getStart();
  const suspends = (node) => {
    if (ts.isFunctionLike(node)) return undefined;
    const suspension = ts.isAwaitExpression(node) ? node : ts.isForOfStatement(node) && node.awaitModifier;
    if (suspension && (suspension.end <= readStart ||
        loops.some((loop) => loop.pos <= suspension.pos && suspension.end <= loop.end))) return true;
    return ts.forEachChild(node, suspends);
  };
  return suspends(fn.body);
};

const checkedFromTargetBinding = (fn, param, handler, checker) => {
  if (handler.target !== 'checked' || handler.args[0] !== 'event' ||
      fn.parameters.length !== 1 || !ts.isObjectBindingPattern(param.name) || param.dotDotDotToken ||
      param.name.elements.length !== 1) return undefined;
  const [binding] = param.name.elements;
  const key = propertyName(binding.propertyName ?? binding.name);
  if (binding.dotDotDotToken || !['target', 'currentTarget'].includes(key) || !ts.isIdentifier(binding.name)) return undefined;
  const accesses = [];
  for (const ref of referencesTo(fn.body, binding.name, checker)) {
    if (deferredTargetRead(fn, ref)) return { manual: 'deferred-event-target-read' };
    const access = memberAccess(ref, 'checked');
    if (!access || access.questionDotToken || ts.isWriteAccess(access) || ts.isDeleteExpression(access.parent)) return undefined;
    if (!readsValueOnEntry(fn, access)) return { manual: 'late-event-target-read' };
    accesses.push(access);
  }
  return accesses.length ? { accesses } : undefined;
};

/** The string literal on the other side of a strict equality comparison. */
const comparedString = (ref) => {
  let operand = ref;
  while (ts.isParenthesizedExpression(operand.parent)) operand = operand.parent;
  const comparison = operand.parent;
  if (!ts.isBinaryExpression(comparison) || comparison.operatorToken.kind !== ts.SyntaxKind.EqualsEqualsEqualsToken)
    return undefined;
  const other = comparison.left === operand ? comparison.right : comparison.left;
  const literal = ts.skipOuterExpressions(other, ts.OuterExpressionKinds.Parentheses);
  return ts.isStringLiteral(literal) ? literal : undefined;
};

/** Names bound or referenced as identifiers in `fn` (property names like `e.target.value` do not count). */
const identifiersIn = (fn) => {
  const names = new Set();
  const visit = (n) => {
    if (ts.isIdentifier(n)) {
      const p = n.parent;
      const isPropName =
        (ts.isPropertyAccessExpression(p) && p.name === n) || (ts.isPropertyAssignment(p) && p.name === n);
      if (!isPropName) names.add(n.text);
    }
    ts.forEachChild(n, visit);
  };
  visit(fn);
  return names;
};

const freeName = (preferred, taken) => {
  for (const candidate of [preferred, `next${preferred[0].toUpperCase()}${preferred.slice(1)}`, `${preferred}5`]) {
    if (!taken.has(candidate)) return candidate;
  }
  return `${preferred}_5`;
};

/**
 * Rewrites an inline arrow function. Returns `{ text, flags }`, or `{ manual }` when it cannot.
 */
/** `() => undefined`, `() => null`, `() => void 0`, `() => {}`: nothing to run on close, so the handler is only renamed. */
const isNoop = (body) =>
  (ts.isBlock(body) && body.statements.length === 0) ||
  body.kind === ts.SyntaxKind.NullKeyword ||
  (ts.isIdentifier(body) && body.text === 'undefined') ||
  ts.isVoidExpression(body);

const rewriteInline = (fn, handler, sf, checker, scalarSlider) => {
  if (handler.open && fn.parameters.length === 0 && isNoop(fn.body)) return { text: null, flags: [] };
  const taken = identifiersIn(fn);
  const bodyStart = fn.body.getStart(sf);
  const bodyText = fn.body.getText(sf);
  const bodyEdits = [];
  const flags = [];
  let firstName = null;
  const detailFields = [];
  const params = fn.parameters;
  if (params.some(hasParameterDefault)) return { manual: 'callback-parameter-default' };
  if (params.length > handler.args.length) return { manual: 'handler-has-more-params-than-the-old-callback' };
  const preferred = firstParamName(handler);
  const targetName = () => {
    firstName ??= freeName(preferred, taken);
    return firstName;
  };
  for (const [i, param] of params.entries()) {
    if (!ts.isIdentifier(param.name) || param.dotDotDotToken) {
      const checked = checkedFromTargetBinding(fn, param, handler, checker);
      if (!checked?.accesses) return checked ?? { fallback: true };
      for (const node of checked.accesses) bodyEdits.push({ node, name: targetName });
      continue;
    }
    const name = param.name.text;
    const kind = handler.args[i];
    const refs = referencesTo(fn.body, param.name, checker);
    if (refs.length === 0) continue;
    if (kind === null) {
      const selectOptionReason = i === 2 ? handler.inlineSelectOptionReason : undefined;
      const literals = selectOptionReason ? refs.map(comparedString) : [];
      if (literals.length !== refs.length || literals.some((literal) => literal?.text !== 'selectOption'))
        return { manual: `uses-old-argument-${i + 1}-with-no-5.0-equivalent` };
      detailFields.push(name === 'reason' ? 'reason' : `reason: ${name}`);
      bodyEdits.push(...literals.map((node) => {
        const quote = sf.text[node.getStart(sf)];
        return { node, name: () => `${quote}${selectOptionReason}${quote}` };
      }));
      continue;
    }
    if (kind === 'next') {
      if (firstName && firstName !== name) return { fallback: true };
      firstName = name;
    } else if (kind === 'next ?? void 0') {
      return { fallback: true };
    } else if (kind === 'event') {
      const rest = [];
      for (const ref of refs) {
        const access = handler.target ? targetAccess(ref, handler.target) : null;
        if (access && handler.target === 'checked') {
          if (deferredTargetRead(fn, ref)) return { manual: 'deferred-event-target-read' };
          if (!readsValueOnEntry(fn, access)) return { manual: 'late-event-target-read' };
        }
        if (access) bodyEdits.push({ node: access, name: () => targetName() });
        else rest.push(ref);
      }
      if (rest.length) {
        detailFields.push(name === 'event' ? 'event' : `event: ${name}`);
        flags.push('native-event');
      }
    } else if (kind.startsWith('details.')) {
      const key = kind.slice('details.'.length);
      detailFields.push(name === key ? key : `${key}: ${name}`);
      if (key === 'reason') flags.push('reason-vocabulary');
    } else if (kind.startsWith('wrap:')) {
      const key = kind.slice('wrap:'.length);
      for (const ref of refs) {
        const access = memberAccess(ref, key);
        if (!access) return { manual: 'wrapped-argument-used-as-a-whole' };
        bodyEdits.push({ node: access, name: () => targetName() });
      }
    }
  }
  const edits = bodyEdits.map(({ node, name }) => ({
    start: node.getStart(sf) - bodyStart,
    end: node.getEnd() - bodyStart,
    text: name(),
  }));
  let body = applyEdits(bodyText, edits);
  const newParams = [];
  if (handler.open) {
    newParams.push(freeName('open', taken));
    if (ts.isBlock(fn.body)) body = `{ if (!${newParams[0]}) ${body} }`;
    else body = `{ if (!${newParams[0]}) { ${body}; } }`;
  } else if (firstName) newParams.push(firstName);
  if (detailFields.length) {
    if (!newParams.length) newParams.push(`_${preferred}`);
    newParams.push(`{ ${detailFields.join(', ')} }`);
  }
  if (scalarSlider && firstName) {
    const statements = ts.isBlock(fn.body) ? body.slice(1, -1) : `return ${body};`;
    body = `{ if (typeof ${firstName} !== 'number') return; ${statements} }`;
  }
  const asyncKw = fn.modifiers?.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword) ? 'async ' : '';
  return { text: `${asyncKw}(${newParams.join(', ')}) => ${body}`, flags };
};

const CAPTURED_HANDLER = 'capturedHandler';
const CHANGE_DETAIL_KEYS = new Set(['reason', 'event', 'source', 'cancel', 'canceled']);

const propertyName = (node) =>
  node && (ts.isIdentifier(node) || ts.isStringLiteral(node)) ? node.text : undefined;

const isConstVariable = (declaration) =>
  declaration && ts.isVariableDeclaration(declaration) && Boolean(declaration.parent.flags & ts.NodeFlags.Const);

const localDeclaration = (expr, checker) => {
  const value = ts.skipOuterExpressions(expr);
  return ts.isIdentifier(value) ? checker.getSymbolAtLocation(value)?.valueDeclaration : undefined;
};

const PRIVATE_HANDLER_COMPONENTS = new Set(['Input', 'Select', 'Tabs', 'ToggleButtonGroup']);

const boundVanguardComponent = (tag, checker, packageNames) => {
  const binding = checker.getSymbolAtLocation(tag)?.declarations?.[0];
  if (!binding || !ts.isImportSpecifier(binding) || binding.isTypeOnly) return undefined;
  const clause = binding.parent.parent;
  const spec = clause.parent.moduleSpecifier;
  if (clause.isTypeOnly || !ts.isStringLiteral(spec) || !isVanguardImport(spec.text, packageNames)) return undefined;
  return (binding.propertyName ?? binding.name).text;
};

/** `prop`, `prop="x"`, `prop={'x'}`, `prop={1}`, `prop={\`x\`}`: a value whose removal drops no side effect or binding. */
const isLiteralAttribute = (attr) => {
  if (!attr.initializer || ts.isStringLiteral(attr.initializer)) return true;
  const expr = attr.initializer.expression && ts.skipOuterExpressions(attr.initializer.expression, ts.OuterExpressionKinds.Parentheses);
  return Boolean(
    expr &&
      (ts.isStringLiteral(expr) ||
        ts.isNoSubstitutionTemplateLiteral(expr) ||
        ts.isNumericLiteral(expr) ||
        expr.kind === ts.SyntaxKind.TrueKeyword ||
        expr.kind === ts.SyntaxKind.FalseKeyword),
  );
};

const namedHandlerReferenceReview = (ref, component, handler, checker, packageNames) => {
  let use = ref;
  while (ts.isParenthesizedExpression(use.parent)) use = use.parent;
  const parent = use.parent;
  if (ts.isCallExpression(parent) && parent.expression === use) return 'handler is called directly';
  if (ts.isExportSpecifier(parent) || ts.isExportAssignment(parent)) return 'handler is exported';
  const attr = ts.isJsxExpression(parent) && parent.parent;
  const element = attr && ts.isJsxAttribute(attr) && attr.parent.parent;
  if (!element) return 'handler escapes through another reference';
  if (attr.name.getText() !== handler.from ||
      boundVanguardComponent(element.tagName, checker, packageNames) !== component)
    return `handler is also passed to ${element.tagName.getText()}.${attr.name.getText()} outside this Vanguard callback`;
  const attrs = element.attributes.properties;
  if (attrs.some(ts.isJsxSpreadAttribute) ||
      attrs.filter((item) => ts.isJsxAttribute(item) && item.name.getText() === handler.from).length !== 1 ||
      attrs.some((item) => ts.isJsxAttribute(item) && item.name.getText() === handler.to))
    return 'handler has a JSX use with a spread or competing callback';
  if (component === 'Input' && attrs.some((item) => ts.isJsxAttribute(item) &&
      item.name.getText() === 'triggerChangeOnStateFieldChange'))
    return 'handler can receive an imperative bound value';
  return undefined;
};

const containsDirectEval = (node) => {
  if (ts.isCallExpression(node)) {
    const callee = ts.skipOuterExpressions(node.expression);
    if (ts.isIdentifier(callee) && callee.text === 'eval') return true;
  }
  return ts.forEachChild(node, containsDirectEval);
};

/** Reading the DOM value later could observe a write, suspension, or different invocation. */
const readsValueOnEntry = (fn, access) => {
  const first = ts.isBlock(fn.body) ? fn.body.statements[0] : fn.body;
  for (let child = access; child !== first; child = child.parent) {
    const parent = child.parent;
    if ((parent === fn.body && parent !== first) || parent === fn) return false;
    if (ts.isCallExpression(parent) && ts.isIdentifier(parent.expression)) {
      const index = parent.arguments.indexOf(child);
      if (index >= 0 && parent.arguments.slice(0, index).every((arg) => ts.isIdentifier(arg) || ts.isLiteralExpression(arg)))
        continue;
    }
    if (ts.isParenthesizedExpression(parent) ||
        (ts.isVariableDeclaration(parent) && parent.initializer === child) ||
        (ts.isVariableDeclarationList(parent) && parent.declarations[0] === child) ||
        ts.isVariableStatement(parent) || ts.isExpressionStatement(parent) || ts.isReturnStatement(parent)) continue;
    return false;
  }
  return true;
};

const namedHandlerPlan = (component, handler, expr, sf, projectAt, packageNames) => {
  if (handler.from !== 'onChange' || handler.args?.[0] !== 'event' ||
      !PRIVATE_HANDLER_COMPONENTS.has(component)) return undefined;
  const binding = ts.skipOuterExpressions(expr, ts.OuterExpressionKinds.Parentheses);
  if (!ts.isIdentifier(binding)) return undefined;
  const project = projectAt(binding, sf);
  if (!project) return { review: 'handler could not be resolved in the TypeScript project' };
  const { node, checker } = project;
  const source = node.getSourceFile();
  const declaration = localDeclaration(node, checker);
  if (!declaration || declaration.getSourceFile() !== source)
    return { review: 'handler implementation could not be resolved locally' };
  if (ts.getCombinedModifierFlags(declaration) & ts.ModifierFlags.Export) return { review: 'handler is exported' };
  let owner = declaration;
  while (ts.isBindingElement(owner)) owner = owner.parent.parent;
  if (ts.isParameter(owner)) return { review: 'handler is supplied by a caller' };
  if (owner !== declaration) return { review: 'handler comes from a destructured value' };
  const fn = isConstVariable(declaration) && declaration.initializer;
  if (!fn || !ts.isExternalModule(source)) return { review: 'handler is not a private const binding' };
  if (ts.isCallExpression(fn)) return { review: 'handler is returned by a hook or factory' };
  if (!ts.isArrowFunction(fn)) return { review: 'handler initializer is not a direct arrow' };
  if (declaration.type) return { review: 'handler has an explicit function type' };
  const params = fn.parameters;
  if (params.length !== handler.args.length) return { review: 'handler takes a different number of arguments' };
  if (fn.typeParameters?.length ||
      params.some((param) => !ts.isIdentifier(param.name) || param.dotDotDotToken || param.initializer))
    return { review: 'handler uses generic, default, rest, or destructured parameters' };

  const [event, next] = params;
  const refs = referencesTo(fn, event.name, checker).filter((ref) => ref !== event.name);
  const edits = [];
  if (component === 'Input') {
    const access = refs.length === 1 && targetAccess(refs[0], 'value');
    if (!access || access.questionDotToken || access.expression.questionDotToken ||
        ts.isWriteAccess(access) || ts.isDeleteExpression(access.parent))
      return { review: 'handler uses the event beyond a direct value read' };
    if (!readsValueOnEntry(fn, access)) return { review: 'handler changes the event read timing' };
    const names = identifiersIn(fn);
    const value = freeName('value', names);
    if (names.has(value)) return { review: 'handler has no available name for the value parameter' };
    const type = /\.[cm]?tsx?$/.test(sf.fileName) ? ': string' : '';
    const param = `${value}${type}`;
    const hasParens = source.text[params.pos - 1] === '(';
    edits.push({ start: event.getStart(source), end: event.end, text: hasParens ? param : `(${param})` });
    edits.push({ start: access.getStart(source), end: access.end, text: value });
  } else {
    if (refs.length) return { review: 'handler reads the legacy event' };
    const separator = /^\s*,[ \t]*/.exec(source.text.slice(event.end, next.getStart(source)));
    if (!separator) return { review: 'handler has comments between its parameters' };
    edits.push({ start: event.getStart(source), end: event.end + separator[0].length, text: '' });
  }

  // An unexported binding in an ES module can only be reached through references in this file.
  const uses = referencesTo(source, declaration.name, checker).filter((ref) => ref !== declaration.name);
  if (!uses.includes(node)) return { review: 'handler references could not be verified' };
  for (const ref of uses) {
    const review = namedHandlerReferenceReview(ref, component, handler, checker, packageNames);
    if (review) return { review };
  }
  if (containsDirectEval(source)) return { review: 'handler references cannot be verified in a file using eval' };
  return { edits, declaration: declaration.getStart(source) };
};

const callbackAt = (expr, checker) => {
  const value = ts.skipOuterExpressions(expr);
  if (ts.isArrowFunction(value) || ts.isFunctionExpression(value)) return value;
  if (ts.isCallExpression(value) && value.arguments.length === 1 && ts.isParenthesizedExpression(value.expression)) {
    const factory = value.expression.expression;
    if (ts.isArrowFunction(factory) && factory.parameters.length === 1 &&
        propertyName(factory.parameters[0].name) === CAPTURED_HANDLER && ts.isArrowFunction(factory.body))
      return factory.body;
  }
  const declaration = localDeclaration(value, checker);
  if (declaration && ts.isFunctionDeclaration(declaration)) return declaration;
  const init = isConstVariable(declaration) && declaration.initializer;
  return init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) ? init : undefined;
};

/** The retained Tabs callback name needs evidence from the second argument, independent of its spelling. */
const sameNameShape = (expr, checker) => {
  const declaration = localDeclaration(expr, checker);
  if (declaration && ts.isVariableDeclaration(declaration) && !isConstVariable(declaration)) return 'mutable';
  const fn = callbackAt(expr, checker);
  if (!fn) return 'unknown';
  const parameter = fn.parameters[1];
  if (!parameter) return fn.parameters.some((p) => p.dotDotDotToken) ? 'unknown' : 'current';
  if (ts.isObjectBindingPattern(parameter.name)) {
    const bindings = parameter.name.elements;
    const keys = bindings
      .filter((binding) => !binding.dotDotDotToken)
      .map((binding) => propertyName(binding.propertyName ?? binding.name));
    if (keys.length === 0 && bindings.length > 0) return 'unknown';
    if (keys.some((key) => key && !CHANGE_DETAIL_KEYS.has(key))) return 'legacy-destructuring';
    return keys.every((key) => CHANGE_DETAIL_KEYS.has(key)) ? 'current' : 'unknown';
  }
  if (!ts.isIdentifier(parameter.name)) return 'unknown';
  if (/\bSyntheticEvent\b/.test(parameter.type?.getText() ?? '')) return 'legacy';
  if (!fn.body) return 'unknown';
  const refs = [
    ...referencesTo(fn.body, parameter.name, checker),
    ...fn.parameters.filter(hasParameterDefault)
      .flatMap((param) => referencesTo(param, parameter.name, checker).filter((ref) => ref !== parameter.name)),
  ];
  const keys = refs.map((ref) => {
    const access = ref.parent;
    if (ts.isPropertyAccessExpression(access) && access.expression === ref) return access.name.text;
    if (ts.isElementAccessExpression(access) && access.expression === ref && ts.isStringLiteral(access.argumentExpression))
      return access.argumentExpression.text;
    return undefined;
  });
  if (keys.some((key) => key && !CHANGE_DETAIL_KEYS.has(key)))
    return keys.some((key) => CHANGE_DETAIL_KEYS.has(key)) ? 'legacy-mixed' : 'legacy';
  return keys.every((key) => CHANGE_DETAIL_KEYS.has(key)) ? 'current' : 'unknown';
};

const jsxExpression = (attribute) =>
  attribute?.initializer && ts.isJsxExpression(attribute.initializer) ? attribute.initializer.expression : undefined;

const constituents = (type) => type.isUnion() ? type.types : [type];
const nullish = ts.TypeFlags.Null | ts.TypeFlags.Undefined | ts.TypeFlags.Void;
const unknownish = ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.Instantiable;
const mayInclude = (type, flags) => constituents(type).some((part) => part.flags & (flags | unknownish));

const nullishCoalescing = (expr) => {
  const value = ts.skipOuterExpressions(expr, ts.OuterExpressionKinds.Parentheses);
  return ts.isBinaryExpression(value) && value.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken
    ? value : undefined;
};

// A coalescing expression can only return null or undefined through its right operand.
const coalescingTail = (expr) => {
  const binary = nullishCoalescing(expr);
  return binary ? coalescingTail(binary.right) : expr;
};

const isNullishLiteral = (expr, checker) => {
  const value = ts.skipOuterExpressions(expr, ts.OuterExpressionKinds.Parentheses);
  const isGlobalUndefined = ts.isIdentifier(value) && value.text === 'undefined' &&
    !checker.getSymbolAtLocation(value)?.declarations?.length;
  return value.kind === ts.SyntaxKind.NullKeyword || isGlobalUndefined ||
    (ts.isVoidExpression(value) && ts.isNumericLiteral(value.expression));
};

const coalesceExpression = (expr, sf, checker, fallback, flags) => {
  const binary = nullishCoalescing(expr);
  if (binary && isNullishLiteral(binary.right, checker)) {
    const tailType = checker.getTypeAtLocation(coalescingTail(binary.left));
    if (!mayInclude(tailType, flags)) return binary.left.getText(sf);
    return coalesceExpression(binary.left, sf, checker, fallback, flags);
  }
  if (isNullishLiteral(expr, checker)) return fallback;
  const raw = expr.getText(sf);
  const simple = ts.isIdentifier(expr) || ts.isPropertyAccessExpression(expr) ||
    ts.isElementAccessExpression(expr) || ts.isCallExpression(expr) || ts.isParenthesizedExpression(expr) || binary;
  return `${simple ? raw : `(${raw})`} ?? ${fallback}`;
};

const coalesceNullish = (expr, sf, checker, fallback) =>
  constituents(checker.getTypeAtLocation(coalescingTail(expr)))
    .some((part) => part.flags & (nullish | ts.TypeFlags.Any | ts.TypeFlags.Unknown))
    ? coalesceExpression(expr, sf, checker, fallback, nullish) : undefined;

const radioOptionsExcludeNull = (expr, sf, checker, projectAt) => {
  if (!expr) return false;
  const options = ts.skipOuterExpressions(expr, ts.OuterExpressionKinds.Parentheses);
  const locallyNonNull = (item) => {
    if (!ts.isObjectLiteralExpression(item) ||
        item.properties.some((prop) => ts.isSpreadAssignment(prop) || ts.isComputedPropertyName(prop.name))) return false;
    const value = item.properties.findLast((prop) => propertyName(prop.name) === 'value');
    return value && ts.isPropertyAssignment(value) &&
      !mayInclude(checker.getTypeAtLocation(value.initializer), ts.TypeFlags.Null);
  };
  if (ts.isArrayLiteralExpression(options) && options.elements.every(locallyNonNull)) return true;
  const project = projectAt(expr, sf);
  if (!project) return false;
  const projectChecker = project.checker;
  const row = projectChecker.getIndexTypeOfType(projectChecker.getTypeAtLocation(project.node), ts.IndexKind.Number);
  const val = row && projectChecker.getTypeOfPropertyOfType(row, 'value');
  return val && !mayInclude(val, ts.TypeFlags.Null);
};

const isNumeric = (type) => {
  const members = constituents(type);
  return members.some((part) => part.flags & ts.TypeFlags.NumberLike) &&
    members.every((part) => part.flags & (ts.TypeFlags.NumberLike | nullish));
};

const reactStateInitialValue = (expr, checker) => {
  const declaration = localDeclaration(expr, checker);
  if (!declaration || !ts.isBindingElement(declaration) || !ts.isArrayBindingPattern(declaration.parent) ||
      declaration.parent.elements[0] !== declaration) return undefined;
  const variable = declaration.parent.parent;
  const call = ts.isVariableDeclaration(variable) && variable.initializer;
  if (!call || !ts.isCallExpression(call)) return undefined;
  const callee = call.expression;
  const imported = ts.isPropertyAccessExpression(callee) ? callee.expression : callee;
  const symbol = checker.getSymbolAtLocation(imported);
  const binding = symbol?.declarations?.[0];
  const name = ts.isPropertyAccessExpression(callee) ? callee.name.text
    : binding && ts.isImportSpecifier(binding) ? (binding.propertyName ?? binding.name).text : undefined;
  if (name !== 'useState' || !binding) return undefined;
  let statement = binding.parent;
  while (statement && !ts.isImportDeclaration(statement)) statement = statement.parent;
  if (!statement || !ts.isStringLiteral(statement.moduleSpecifier) || statement.moduleSpecifier.text !== 'react')
    return undefined;
  return call.typeArguments?.[0]
    ? checker.getTypeFromTypeNode(call.typeArguments[0])
    : call.arguments[0] && checker.getTypeAtLocation(call.arguments[0]);
};

const scalarSliderValue = (value, expr, checker) => {
  if (value) {
    const type = checker.getTypeAtLocation(value);
    if (isNumeric(type)) return true;
    if (ts.isArrayLiteralExpression(ts.skipOuterExpressions(value))) return false;
    const initial = reactStateInitialValue(value, checker);
    if (initial) return isNumeric(initial);
  }
  const callback = callbackAt(expr, checker);
  const annotation = callback?.parameters[1]?.type;
  return annotation ? isNumeric(checker.getTypeFromTypeNode(annotation)) : false;
};

const projectCallbackBody = (expr, checker, seen = new Set()) => {
  const value = ts.skipOuterExpressions(expr);
  if (ts.isArrowFunction(value) || ts.isFunctionExpression(value)) return value;
  let symbol = checker.getSymbolAtLocation(value);
  if (symbol?.flags & ts.SymbolFlags.Alias) symbol = checker.getAliasedSymbol(symbol);
  if (!symbol || seen.has(symbol)) return undefined;
  seen.add(symbol);
  const declaration = symbol.valueDeclaration;
  if (!declaration) return undefined;
  if (ts.isFunctionDeclaration(declaration) || ts.isMethodDeclaration(declaration))
    return declaration.body ? declaration : undefined;
  if ((isConstVariable(declaration) || ts.isPropertyAssignment(declaration)) && declaration.initializer)
    return projectCallbackBody(declaration.initializer, checker, seen);
  return undefined;
};

const readsInvocationArguments = (expr, checker, signatures, implementation) => {
  const callbacks = [callbackAt(expr, checker), ...signatures.map((signature) => signature.getDeclaration()), implementation];
  const reads = (node) => {
    if (ts.isFunctionLike(node) && !ts.isArrowFunction(node)) return undefined;
    if (ts.isIdentifier(node) && node.text === 'arguments' &&
        !(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node)) return true;
    return ts.forEachChild(node, reads);
  };
  return callbacks.some((callback) => callback?.body && !ts.isArrowFunction(callback) &&
    (reads(callback.body) || callback.parameters.some((parameter) => reads(parameter))));
};

const literalSpreadProps = (attributes) => {
  const props = new Map();
  const collect = (expression) => {
    const object = ts.skipOuterExpressions(expression);
    if (!ts.isObjectLiteralExpression(object)) return;
    for (const property of object.properties) {
      if (ts.isSpreadAssignment(property)) collect(property.expression);
      else {
        const key = property.name;
        const name = key && ts.isComputedPropertyName(key)
          ? ts.isStringLiteralLike(key.expression) && key.expression.text
          : propertyName(key);
        if (name) props.set(name, ts.isPropertyAssignment(property) ? property.initializer : property.name);
      }
    }
  };
  for (const attribute of attributes) if (ts.isJsxSpreadAttribute(attribute)) collect(attribute.expression);
  return props;
};

const writtenBindings = (sf, checker) => {
  const bindings = new Set();
  const visit = (node) => {
    if (ts.isIdentifier(node) && ts.isWriteAccess(node)) {
      const symbol = ts.isShorthandPropertyAssignment(node.parent)
        ? checker.getShorthandAssignmentValueSymbol(node.parent)
        : checker.getSymbolAtLocation(node);
      if (symbol) bindings.add(symbol);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return bindings;
};

/** Only declarations that resolve to an initialized local function can use a direct call. */
const isLocalFunction = (checker, expr) => {
  const declaration = localDeclaration(expr, checker);
  if (!declaration) return false;
  if (ts.isFunctionDeclaration(declaration) || ts.isFunctionExpression(declaration)) return Boolean(declaration.body);
  if (!isConstVariable(declaration)) return false;
  const init = declaration.initializer;
  return Boolean(init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init)));
};

const adapterArguments = (args, signatures) => {
  if (!signatures.length || signatures.some((sig) => sig.getDeclaration()?.parameters?.some((p) => p.dotDotDotToken)))
    return args;
  const maxParameters = Math.max(...signatures.map((sig) => sig.getParameters().length));
  return args.slice(0, maxParameters);
};

const legacyEventPolicy = (args, signatures) => {
  const index = args.indexOf('event');
  if (index === -1 || signatures.length !== 1) return undefined;
  const parameter = signatures[0].getParameters()[index]?.valueDeclaration;
  if (!parameter || !ts.isParameter(parameter) || !parameter.type || parameter.dotDotDotToken) return undefined;
  const type = parameter.type;
  const members = ts.isUnionTypeNode(type) ? type.types : [type];
  const acceptsNull = members.some((part) => ts.isLiteralTypeNode(part) && part.literal.kind === ts.SyntaxKind.NullKeyword);
  const acceptsUndefined = Boolean(parameter.questionToken || parameter.initializer) ||
    members.some((part) => [
      ts.SyntaxKind.UndefinedKeyword, ts.SyntaxKind.VoidKeyword, ts.SyntaxKind.AnyKeyword, ts.SyntaxKind.UnknownKeyword,
    ].includes(part.kind));
  return {
    required: !acceptsUndefined && !acceptsNull,
    nullFallback: !acceptsUndefined && acceptsNull,
    // Preserve the annotation for consumers of the native event. The report still flags React-specific behavior.
    cast: members.some((part) => !['Event', 'null', 'undefined', 'void', 'any', 'unknown'].includes(part.getText())),
    index,
  };
};

/** `defined`: the handler is known to be a function; otherwise it may be an optional prop and is called with `?.`. */
const buildAdapter = (exprText, isSimple, handler, { defined, taken, capture, eventPolicy, scalarSlider }) => {
  if (handler.args.some((a) => a === null))
    return { manual: 'adapter-cannot-pass-old-arguments-with-no-5.0-equivalent' };
  const first = freeName(firstParamName(handler), taken);
  const details = freeName('details', taken);
  const callee = capture ? CAPTURED_HANDLER : isSimple ? exprText : `(${exprText})`;
  const flags = [];
  let usesDetails = false;
  const argExprs = handler.args.map((kind) => {
    if (kind === 'next') return first;
    if (kind === 'next ?? void 0') return `${first} ?? void 0`;
    if (kind === 'event') {
      usesDetails = true;
      flags.push('native-event');
      const event = `${details}.event${eventPolicy?.nullFallback ? ' ?? null' : ''}`;
      return eventPolicy?.cast
        ? `(${event}) as unknown as Parameters<NonNullable<typeof ${callee}>>[${eventPolicy.index}]`
        : event;
    }
    if (kind.startsWith('details.')) {
      usesDetails = true;
      if (kind === 'details.reason') flags.push('reason-vocabulary');
      return details + kind.slice('details'.length);
    }
    if (kind.startsWith('wrap:')) return `{ ${kind.slice('wrap:'.length)}: ${first} }`;
    throw new Error(`unknown arg kind ${kind}`);
  });
  const call = `${callee}${defined && !capture ? '' : '?.'}(${argExprs.join(', ')})`;
  const usesFirst = handler.open || handler.args.some((kind) => kind.startsWith('next') || kind.startsWith('wrap:'));
  const params = [usesFirst ? first : `_${first}`, ...(usesDetails ? [details] : [])];
  const paramText = !usesDetails && !usesFirst ? '' : params.join(', ');
  const statement = handler.open ? `if (!${first}) ${call};` : `return ${call};`;
  let text = handler.open ? `(${paramText}) => { ${statement} }` : `(${paramText}) => ${call}`;
  const guards = [
    scalarSlider && handler.args.includes('next') ? `if (typeof ${first} !== 'number') return;` : '',
    eventPolicy?.required ? `if (${details}.event === undefined) return;` : '',
  ].filter(Boolean);
  if (guards.length) text = `(${paramText}) => { ${guards.join(' ')} ${statement} }`;
  return { text: capture ? `((${CAPTURED_HANDLER}) => ${text})(${exprText})` : text, flags };
};

/** @param {{ packageNames?: string[], only?: string[] | null, checkSameName?: boolean, tsconfig?: string }} options */
export const createTransform =
  ({ packageNames = DEFAULT_PACKAGE_NAMES, only = null, checkSameName = false, tsconfig } = {}) => {
  const projectAt = projectLookup(tsconfig);
  return (file, text, outerReport) => {
    // Buffer this file's report lines: they reach the report only if the file's edits apply.
    const calls = [];
    const report = {
      count: (...a) => calls.push(['count', a]),
      skip: (...a) => calls.push(['skip', a]),
      flag: (...a) => calls.push(['flag', a]),
    };
    const commit = () => {
      for (const [m, a] of calls) outerReport[m](...a);
    };
    if (!packageNames.some((p) => text.includes(p))) return text;
    const sf = parse(file, text);
    const locals = vanguardImports(sf, packageNames);
    let checker;
    const edits = checkSameName ? [] : migrateMockFactories(sf, {
      packageNames, only, report, getChecker: () => (checker ??= checkerFor(sf)), referencesTo,
    });
    if (!locals.size && !edits.length) {
      commit();
      return text;
    }
    const rewrittenDeclarations = new Set();
    let writes;

    // Coverage C2 rows 30, 35, 80, 81: 5.0 contracts a person settles; listed, never changed.
    const reviewContracts = (component, byName, line) => {
      if (component === 'Slider' && byName.has('onChangeCommitted')) {
        const value = jsxExpression(byName.get('value')) ?? jsxExpression(byName.get('defaultValue'));
        const commit = jsxExpression(byName.get('onChangeCommitted'));
        if (!scalarSliderValue(value, commit, (checker ??= checkerFor(sf))))
          report.skip(file, line, 'slider-commit-payload', 'Slider.onChangeCommitted: the value is number | number[]');
      }
      if (component === 'EditSocialMediaLinksForm' && byName.has('fieldNames'))
        for (const prop of ['onUrlChange', 'fieldBindings'])
          if (byName.has(prop)) report.skip(file, line, 'field-names-take-over', `${component}: ${prop}`);
      if (
        (component === 'EditCategories' || component === 'EditServiceAreasForm') &&
        byName.has('onSearchChange') &&
        !byName.has('onSearchCancel')
      )
        report.skip(file, line, 'search-cancel-not-wired', `${component}.onSearchChange`);
    };

    const handleElement = (el) => {
      if (!ts.isIdentifier(el.tagName)) return;
      const component = locals.get(el.tagName.text);
      if (!component || (only && !only.includes(component))) return;
      const rule = RULES_BY_COMPONENT.get(component);
      const line = lineOf(text, el.getStart(sf));
      const attrs = el.attributes.properties;
      const byName = new Map(attrs.filter(ts.isJsxAttribute).map((a) => [a.name.getText(sf), a]));
      const callback = PRIVATE_HANDLER_COMPONENTS.has(component) && jsxExpression(byName.get('onChange'));
      if (callback && ts.isIdentifier(ts.skipOuterExpressions(callback, ts.OuterExpressionKinds.Parentheses)) &&
          boundVanguardComponent(el.tagName, (checker ??= checkerFor(sf)), packageNames) !== component) {
        report.skip(file, line, 'shadowed-vanguard-component', `${component}.onChange`);
        return;
      }
      // Not an old name: the caller gate (checkSameName) does not list these.
      if (!checkSameName) reviewContracts(component, byName, line);
      if (!rule) {
        for (const prop of EXCLUDED[component] ?? [])
          if (byName.has(prop)) report.count(`excluded:${component}.${prop}`);
        return;
      }
      const hasRewrite = Object.keys(rule.props).length > 0 || rule.handlers.some((handler) => !handler.manual);
      const spread = attrs.some(ts.isJsxSpreadAttribute) ? literalSpreadProps(attrs) : undefined;
      if (hasRewrite && spread) {
        const removedNames = [...Object.keys(rule.props), ...rule.handlers.filter((h) => h.from !== h.to).map((h) => h.from)];
        const relevant = removedNames.filter((name) => byName.has(name) || spread.has(name));
        for (const { from, to } of rule.handlers) {
          if (from !== to) continue;
          for (const expr of [jsxExpression(byName.get(from)), spread.get(from)]) {
            if (!expr) continue;
            const shape = sameNameShape(expr, (checker ??= checkerFor(sf)));
            if (shape.startsWith('legacy') || shape === 'mutable' || (!checkSameName && shape === 'unknown')) relevant.push(from);
          }
        }
        report.skip(file, line, 'spread-props', `${component}${relevant.length ? `: ${relevant.join(', ')} visible` : ''}`);
        return;
      }
      for (const [from, to] of Object.entries(rule.props)) {
        const attr = byName.get(from);
        if (!attr) continue;
        if (byName.has(to)) {
          report.skip(file, line, 'old-and-new-prop-both-set', `${component}.${from}/${to}`);
          continue;
        }
        edits.push({ start: attr.name.getStart(sf), end: attr.name.getEnd(), text: to });
        const expr = jsxExpression(attr);
        if (expr && ((from === 'value' && to === 'checked') || (from === 'isOpen' && to === 'open'))) {
          const value = coalesceNullish(expr, sf, (checker ??= checkerFor(sf)), 'false');
          if (value !== undefined) edits.push({ start: expr.getStart(sf), end: expr.getEnd(), text: value });
        }
        report.count(`prop ${component}.${from} → ${to}`);
      }
      for (const handler of rule.handlers) {
        const attr = byName.get(handler.from);
        const where = `${component}.${handler.from}`;
        if (handler.removeLiteral && attr && !attrs.some(ts.isJsxSpreadAttribute) && isLiteralAttribute(attr)) {
          edits.push({ start: attr.getFullStart(), end: attr.getEnd(), text: '' });
          report.count(`removed ${where}`);
          continue;
        }
        if (handler.manual) {
          if (attr || spread?.has(handler.from)) report.skip(file, line, 'manual-by-rule', `${where}: ${handler.manual}`);
          continue;
        }
        if (!attr) continue;
        const rival = rule.handlers.find((h) => h !== handler && h.to === handler.to && byName.has(h.from));
        if ((handler.to !== handler.from && byName.has(handler.to)) || rival) {
          report.skip(file, line, 'old-and-new-prop-both-set', `${where}/${handler.to}`);
          continue;
        }
        const expr = jsxExpression(attr);
        if (!expr) {
          report.skip(file, line, 'callback-not-an-expression', where);
          continue;
        }
        checker ??= checkerFor(sf);
        if (handler.from === handler.to) {
          const shape = sameNameShape(expr, checker);
          if (shape === 'current') {
            if (!checkSameName) report.count(`already-5.0 ${where}`);
            continue;
          }
          if (callbackAt(expr, checker)?.parameters.some(hasParameterDefault)) {
            report.skip(file, line, 'callback-parameter-default', where);
            continue;
          }
          if (shape.startsWith('legacy') && (checkSameName || shape !== 'legacy')) {
            report.skip(file, line, 'legacy-same-name-callback', where);
            continue;
          }
          if (shape === 'unknown' || shape === 'mutable') {
            if (shape === 'mutable' || !checkSameName || ts.isArrowFunction(expr) || ts.isFunctionExpression(expr))
              report.skip(file, line, 'ambiguous-same-name-callback', where);
            continue;
          }
        }
        const controlledValue = handler.keepValueControlled ? jsxExpression(byName.get('value')) : undefined;
        let replacement;
        const tail = controlledValue && coalescingTail(controlledValue);
        const missingValue = ts.TypeFlags.Undefined | ts.TypeFlags.Void;
        if (tail && mayInclude(checker.getTypeAtLocation(tail), missingValue)) {
          const project = projectAt(tail, sf);
          if (!project || mayInclude(project.checker.getTypeAtLocation(project.node), missingValue)) {
            if (!radioOptionsExcludeNull(jsxExpression(byName.get('options')), sf, checker, projectAt)) {
              report.skip(file, line, 'radio-undefined-with-possible-null-option', where);
              continue;
            }
            replacement = coalesceExpression(controlledValue, sf, checker, 'null', missingValue);
          }
        }
        const scalarSlider = component === 'Slider' && scalarSliderValue(jsxExpression(byName.get('value')), expr, checker);
        const named = !checkSameName && namedHandlerPlan(component, handler, expr, sf, projectAt, packageNames);
        let result = ts.isArrowFunction(expr) ? rewriteInline(expr, handler, sf, checker, scalarSlider) : { fallback: true };
        let mode = 'inline';
        if (named?.edits) {
          if (!rewrittenDeclarations.has(named.declaration)) {
            rewrittenDeclarations.add(named.declaration);
            edits.push(...named.edits);
          }
          result = component === 'Select'
            ? buildAdapter(expr.getText(sf), true, { ...handler, args: handler.args.slice(1) }, {
                defined: true, taken: identifiersIn(expr),
              })
            : { text: null, flags: [] };
          mode = 'declaration';
        } else if (result.fallback) {
          const isSimple = ts.isIdentifier(expr) || ts.isPropertyAccessExpression(expr);
          if (handler.args.length === 1 && handler.args[0] === 'next' && !handler.open) {
            result = { text: null, flags: [] };
            mode = 'rename';
          } else {
            const binding = ts.skipOuterExpressions(expr);
            let signatures = checker.getNonNullableType(checker.getTypeAtLocation(expr)).getCallSignatures();
            let recoveredZeroArity = false;
            let project;
            if (handler.args.length && !signatures.length) {
              project = projectAt(expr, sf);
              if (project) {
                const projectType = project.checker.getNonNullableType(project.checker.getTypeAtLocation(project.node));
                const resolved = constituents(projectType).map((part) => part.getCallSignatures());
                if (resolved.every((calls) => calls.length && adapterArguments(handler.args, calls).length === 0)) {
                  signatures = resolved.flat();
                  recoveredZeroArity = true;
                }
              }
            }
            const adapter = { ...handler, args: adapterArguments(handler.args, signatures) };
            if (adapter.args.length < handler.args.length) {
              const declarations = signatures.map((sig) => sig.getDeclaration());
              let implementation;
              if (declarations.some((declaration) => !declaration?.body)) {
                project ??= projectAt(expr, sf);
                implementation = project ? projectCallbackBody(project.node, project.checker) : projectCallbackBody(expr, checker);
                if (!implementation) {
                  report.skip(file, line, 'callback-implementation-unresolved', where);
                  continue;
                }
              }
              if (readsInvocationArguments(expr, checker, signatures, implementation)) {
                report.skip(file, line, 'callback-reads-arguments', where);
                continue;
              }
            }
            const eventPolicy = /\.[cm]?tsx?$/.test(file) ? legacyEventPolicy(adapter.args, signatures) : undefined;
            let capture = !ts.isIdentifier(binding) && (handler.open || eventPolicy?.cast || recoveredZeroArity);
            if (ts.isIdentifier(binding)) {
              // TypeScript versions without its write-access helper conservatively capture identifier adapters.
              if (!ts.isWriteAccess) capture = true;
              else {
                writes ??= writtenBindings(sf, checker);
                capture = writes.has(checker.getSymbolAtLocation(binding));
              }
            }
            if (eventPolicy?.cast && !ts.isIdentifier(expr)) capture = true;
            result = buildAdapter(expr.getText(sf), isSimple, adapter, {
              defined: isLocalFunction(checker, expr),
              taken: identifiersIn(expr),
              capture,
              eventPolicy,
              scalarSlider,
            });
            mode = 'adapter';
          }
        }
        if (result.manual) {
          report.skip(file, line, result.manual, where);
          continue;
        }
        if (handler.to !== handler.from)
          edits.push({ start: attr.name.getStart(sf), end: attr.name.getEnd(), text: handler.to });
        if (replacement !== undefined)
          edits.push({ start: controlledValue.getStart(sf), end: controlledValue.getEnd(), text: replacement });
        if (result.text !== null && result.text !== expr.getText(sf))
          edits.push({ start: expr.getStart(sf), end: expr.getEnd(), text: result.text });
        report.count(`${handler.open ? 'open' : 'value'}-family ${where} → ${handler.to} (${mode})`);
        for (const f of new Set(result.flags))
          report.flag(file, line, f, named?.review && f === 'native-event' ? `${where}: ${named.review}` : where);
      }
    };

    const visit = (node) => {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) handleElement(node);
      ts.forEachChild(node, visit);
    };
    visit(sf);
    if (!edits.length) {
      commit();
      return text;
    }
    try {
      const next = applyEdits(text, edits);
      commit();
      return next;
    } catch {
      // nested JSX inside a rewritten callback: leave the whole file to a person
      outerReport.skip(file, 1, 'overlapping-edits-file-left-untouched');
      return text;
    }
  };
};
