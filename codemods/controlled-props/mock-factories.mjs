import { lineOf, ts } from '../lib/common.mjs';
import { RULES_BY_COMPONENT } from './rules.mjs';

// Native doubles with an unambiguous mapping from the DOM control to the Vanguard callback.
const NATIVE_DOUBLES = {
  Input: { tag: 'input', attribute: 'onChange', reason: 'input-change' },
  Textarea: { tag: 'textarea', attribute: 'onChange', reason: 'input-change' },
  Select: { tag: 'select', attribute: 'onChange', reason: 'input-change', cancelable: true },
  CheckBox: { tag: 'button', attribute: 'onClick', reason: 'press', cancelable: true, spaceActivation: true },
  Tabs: { tag: 'button', attribute: 'onClick', reason: 'item-press', cancelable: true },
};

const fail = (reason) => ({ reason });
const unwrap = (node) => node && ts.skipOuterExpressions(node, ts.OuterExpressionKinds.Parentheses);
const literalName = (node) => node && (ts.isIdentifier(node) || ts.isStringLiteral(node)) ? node.text : undefined;
const isFunction = (node) => node && (ts.isArrowFunction(node) || ts.isFunctionExpression(node));
const replace = (node, text) => ({ start: node.getStart(), end: node.getEnd(), text });

const visit = (node, inspect) => {
  inspect(node);
  ts.forEachChild(node, (child) => visit(child, inspect));
};

const usableName = (suggested, node) => {
  const taken = new Set();
  visit(node, (child) => { if (ts.isIdentifier(child)) taken.add(child.text); });
  let candidate = suggested;
  for (let suffix = 2; taken.has(candidate); suffix++) candidate = `${suggested}${suffix}`;
  return candidate;
};

const factoryObject = (factory) => {
  if (!isFunction(factory)) return undefined;
  if (!ts.isBlock(factory.body)) return unwrap(factory.body);
  const statements = factory.body.statements;
  const last = statements.at(-1);
  // importOriginal factories may bind the actual module before returning. Do not infer conditional returns.
  return last && ts.isReturnStatement(last) && statements.slice(0, -1).every(ts.isVariableStatement)
    ? unwrap(last.expression)
    : undefined;
};

const nativeAttribute = (attribute, { tag, attribute: name }) =>
  attribute && ts.isJsxAttribute(attribute) && literalName(attribute.name) === name &&
  literalName(attribute.parent.parent.tagName) === tag &&
  !attribute.parent.properties.slice(attribute.parent.properties.indexOf(attribute) + 1).some(ts.isJsxSpreadAttribute);

const nativeSpread = (reference, kind) => {
  const spread = reference.parent;
  if (!ts.isJsxSpreadAttribute(spread) || literalName(spread.parent.parent.tagName) !== kind.tag) return undefined;
  if (spread.parent.properties.some((attr) => attr !== spread &&
      (ts.isJsxSpreadAttribute(attr) || literalName(attr.name) === kind.attribute))) return undefined;
  return spread;
};

const bindingFor = (pattern, name) => pattern.elements.find((binding) =>
  !binding.dotDotDotToken && literalName(binding.propertyName ?? binding.name) === name,
);

const propertyType = (specifier, component, name) =>
  `import(${JSON.stringify(specifier)}).${component}Props[${JSON.stringify(name)}]`;

const planPropType = (parameter, specifier, component, handler, spread) => {
  const { type } = parameter;
  if (!type || type.kind === ts.SyntaxKind.AnyKeyword) return [];
  if (spread) {
    const prop = `Pick<import(${JSON.stringify(specifier)}).${component}Props, ${JSON.stringify(handler.to)}>`;
    return [replace(type, `(${type.getText()}) & ${prop}`)];
  }
  if (!ts.isTypeLiteralNode(type)) return undefined;
  const previous = type.members.find((member) => ts.isPropertySignature(member) && literalName(member.name) === handler.from);
  if (!previous?.type || type.members.some((member) => literalName(member.name) === handler.to)) return undefined;
  return [replace(previous.name, handler.to), replace(previous.type, propertyType(specifier, component, handler.to))];
};

// Match an ordinary options.map(option => <option value={option.value}>…) so the DOM string can be
// resolved to the original option and value, including numeric values. Arbitrary rendering is a manual case.
const selectOptions = (fn, element, references) => {
  if (element.attributes.properties.some((part) => ts.isJsxAttribute(part) && literalName(part.name) === 'multiple')) return undefined;
  const binding = bindingFor(fn.parameters[0].name, 'options');
  if (!binding || !ts.isIdentifier(binding.name) || !ts.isJsxElement(element.parent)) return undefined;
  const children = element.parent.children.filter((child) => !ts.isJsxText(child) || child.getText().trim());
  if (children.length !== 1 || !ts.isJsxExpression(children[0])) return undefined;
  const map = unwrap(children[0].expression);
  if (!map || !ts.isCallExpression(map) || !ts.isPropertyAccessExpression(map.expression) || map.expression.name.text !== 'map') return undefined;
  const optionUses = references(fn.body, binding.name);
  if (optionUses.length !== 1 || optionUses[0] !== map.expression.expression) return undefined;
  const render = map.arguments[0];
  if (!isFunction(render) || render.parameters.length !== 1 || !ts.isIdentifier(render.parameters[0].name)) return undefined;
  const child = unwrap(render.body);
  if (!ts.isJsxElement(child) || literalName(child.openingElement.tagName) !== 'option') return undefined;
  const attributes = child.openingElement.attributes.properties;
  const attr = attributes.find((part) => ts.isJsxAttribute(part) && literalName(part.name) === 'value');
  if (attr && attributes.slice(attributes.indexOf(attr) + 1).some(ts.isJsxSpreadAttribute)) return undefined;
  const value = attr?.initializer && ts.isJsxExpression(attr.initializer) && unwrap(attr.initializer.expression);
  if (!value || !ts.isPropertyAccessExpression(value) || value.name.text !== 'value' ||
      !references(render.body, render.parameters[0].name).includes(value.expression)) return undefined;
  return binding.name.text;
};

const nativeHandler = (kind, callback, taken, { value, event, options, typed, keyboard } = {}) => {
  event ??= usableName('event', taken);
  value ??= `${event}.currentTarget.value`;
  let source = kind.attribute === 'onClick' ? "'mouse'" : "'virtual'";
  if (kind.spaceActivation) source = keyboard ? "'keyboard'" : `${event}.detail > 0 ? 'mouse' : 'virtual'`;
  const details = `{ reason: '${kind.reason}', event: ${event}.nativeEvent, source: ${source}`;
  if (!kind.cancelable) return `(${event}) => ${callback}?.(${value}, ${details} })`;
  const canceled = usableName('canceled', taken);
  const cancel = `let ${canceled} = false;`;
  const cancellableDetails = `${details}, cancel() { ${canceled} = true; }, get canceled() { return ${canceled}; }`;
  if (options) {
    const option = usableName('selectedOption', taken);
    const candidate = usableName('candidate', taken);
    const parameter = typed ? `${candidate}: (typeof ${options})[number]` : candidate;
    return `(${event}) => { const ${option} = ${options}.find((${parameter}) => ` +
      `String(${candidate}.value) === ${event}.currentTarget.value); ` +
      `if (!${option}) return; ${cancel} ${callback}?.(${option}.value, ${cancellableDetails}, option: ${option} }); }`;
  }
  const preventNativeClick = keyboard
    ? `if (${event}.key !== ' ' || ${event}.defaultPrevented || ${event}.currentTarget.disabled) return; ${event}.preventDefault(); `
    : '';
  return `(${event}) => { ${preventNativeClick}${cancel} ${callback}?.(${value}, ${cancellableDetails} }); }`;
};

const directHandler = (fn, binding, kind, component, references, sameBindingInScope) => {
  const uses = references(fn, binding.name).filter((ref) => ref !== binding.name);
  if (uses.length !== 1) return undefined;
  const [ref] = uses;
  if (component === 'Tabs') {
    const call = ref.parent;
    const eventAdapter = call.parent;
    if (!ts.isCallExpression(call) || call.expression !== ref || call.arguments.length !== 2 ||
        !ts.isArrowFunction(eventAdapter) || eventAdapter.body !== call || eventAdapter.parameters.length !== 1 ||
        !ts.isIdentifier(eventAdapter.parameters[0].name) || eventAdapter.parameters[0].initializer ||
        !references(call, eventAdapter.parameters[0].name).includes(call.arguments[0]) ||
        ts.isSpreadElement(call.arguments[1])) return undefined;
    const attribute = eventAdapter.parent.parent;
    if (!ts.isJsxExpression(eventAdapter.parent) || !nativeAttribute(attribute, kind)) return undefined;
    return { expression: eventAdapter, event: eventAdapter.parameters[0].name.text, value: call.arguments[1].getText() };
  }
  const attribute = ref.parent.parent;
  if (!ts.isJsxExpression(ref.parent) || !nativeAttribute(attribute, kind)) return undefined;
  if (component !== 'CheckBox') return { expression: ref, element: attribute.parent.parent };
  const checked = bindingFor(fn.parameters[0].name, 'checked');
  const element = attribute.parent.parent;
  const type = element.attributes.properties.find((attr) => ts.isJsxAttribute(attr) && literalName(attr.name) === 'type');
  if (!checked || !ts.isIdentifier(checked.name) || checked.initializer || !sameBindingInScope(checked.name, ref) ||
      !type?.initializer || !ts.isStringLiteral(type.initializer) || type.initializer.text !== 'button') return undefined;
  return { expression: ref, element, value: `!${checked.name.text}` };
};

const factoryPlan = (factory, component, specifier, handler, references, sameBindingInScope, typed) => {
  const returned = factoryObject(factory);
  if (!returned || !ts.isObjectLiteralExpression(returned)) return fail('mock-factory-not-literal');
  const matches = returned.properties.filter((prop) => literalName(prop.name) === component);
  if (!matches.length) {
    // An unrecognized spread or computed key could still define the component.
    return returned.properties.some((prop) => !literalName(prop.name)) ? fail('mock-export-unresolved') : undefined;
  }
  const [entry] = matches;
  if (matches.length !== 1 || !ts.isPropertyAssignment(entry) || returned.properties.slice(returned.properties.indexOf(entry) + 1)
    .some((prop) => !literalName(prop.name))) return fail('mock-export-unresolved');
  const fn = unwrap(entry.initializer);
  if (!isFunction(fn) || fn.parameters.length > 1) return fail('mock-component-unresolved');
  const [param] = fn.parameters;
  if (!param) return undefined;
  if (ts.isIdentifier(param.name)) {
    const escapes = references(fn.body, param.name).some((ref) =>
      !ts.isPropertyAccessExpression(ref.parent) || ref.parent.expression !== ref || ref.parent.name.text === handler.from,
    );
    return escapes ? fail('mock-props-escape') : undefined;
  }
  if (!ts.isObjectBindingPattern(param.name) || param.initializer) return fail('mock-props-escape');
  const previous = bindingFor(param.name, handler.from);
  if (bindingFor(param.name, handler.to)) return previous ? fail('mock-old-and-new-prop') : undefined;
  const rest = param.name.elements.find((binding) => binding.dotDotDotToken);
  if (!previous && !rest) return undefined;
  const kind = NATIVE_DOUBLES[component];
  if (!kind || (kind.attribute === 'onClick' && !previous)) return fail('mock-handler-use-unresolved');
  if (previous && (!ts.isIdentifier(previous.name) || previous.initializer)) return fail('mock-handler-use-unresolved');
  const plan = previous && directHandler(fn, previous, kind, component, references, sameBindingInScope);
  const spreadUses = !previous && ts.isIdentifier(rest.name) ? references(fn.body, rest.name) : [];
  const spread = spreadUses.length === 1 ? nativeSpread(spreadUses[0], kind) : undefined;
  if (!plan && !spread) return fail('mock-handler-use-unresolved');
  if (kind.spaceActivation && plan.element.attributes.properties.some((attr) =>
    ts.isJsxSpreadAttribute(attr) || literalName(attr.name) === 'onKeyUp' || literalName(attr.name) === 'onKeyUpCapture',
  )) return fail('mock-checkbox-keyboard-unresolved');
  const options = component === 'Select' && selectOptions(fn, plan?.element ?? spread.parent.parent, references);
  if (component === 'Select' && !options) return fail('mock-select-option-mapping-unresolved');
  const types = planPropType(param, specifier, component, handler, spread);
  if (!types) return fail('mock-prop-type-unresolved');
  const callback = usableName(handler.to, fn);
  const binding = callback === handler.to ? callback : `${handler.to}: ${callback}`;
  const text = nativeHandler(kind, callback, fn, { ...plan, options, typed });
  if (previous) {
    const edits = [...types, replace(previous, binding), replace(plan.expression, text)];
    if (kind.spaceActivation) {
      const afterClick = plan.expression.parent.parent.getEnd();
      const onKeyUp = nativeHandler(kind, callback, fn, { ...plan, keyboard: true });
      edits.push({ start: afterClick, end: afterClick, text: ` onKeyUp={${onKeyUp}}` });
    }
    return edits;
  }
  return [...types, { start: rest.getStart(), end: rest.getStart(), text: `${binding}, ` },
    { start: spread.getEnd(), end: spread.getEnd(), text: ` ${kind.attribute}={${text}}` }];
};

export const migrateMockFactories = (sf, { packageNames, only, report, getChecker, referencesTo }) => {
  if (!/\.mock\s*\(/u.test(sf.text)) return [];
  const edits = [];
  visit(sf, (node) => {
    if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression) || node.expression.name.text !== 'mock') return;
    const [arg, factory] = node.arguments;
    if (!arg || !ts.isStringLiteral(arg) || !factory) return;
    const owner = packageNames.find((name) => arg.text.startsWith(`${name}/`));
    const component = owner && arg.text.slice(owner.length + 1);
    if (!component || (only && !only.includes(component))) return;
    const handlers = RULES_BY_COMPONENT.get(component)?.handlers.filter((rule) => rule.to && rule.from !== rule.to);
    if (!handlers?.length) return;
    const receiver = node.expression.expression;
    if (!ts.isIdentifier(receiver)) return;
    const checker = getChecker();
    const binding = checker.getSymbolAtLocation(receiver)?.declarations?.[0];
    if (!binding || !ts.isImportSpecifier(binding) || (binding.propertyName ?? binding.name).text !== 'vi') return;
    const importFrom = binding.parent.parent.parent;
    if (!ts.isImportDeclaration(importFrom) || literalName(importFrom.moduleSpecifier) !== 'vitest') return;
    const references = (region, name) => referencesTo(region, name, checker);
    if (handlers.length !== 1) {
      report.skip(sf.fileName, lineOf(sf.text, node.getStart()), 'mock-multiple-handler-rules', component);
      return;
    }
    const [handler] = handlers;
    const sameBindingInScope = (bindingName, at) =>
      checker.getSymbolAtLocation(bindingName) === checker.resolveName(bindingName.text, at, ts.SymbolFlags.Value, false);
    const plan = factoryPlan(factory, component, arg.text, handler, references, sameBindingInScope, /\.[cm]?tsx?$/u.test(sf.fileName));
    if (!plan) return;
    if (plan.reason) {
      const message = plan.reason === 'mock-props-escape' ? ': the props or callback leave the double; review their test consumers' : '';
      report.skip(sf.fileName, lineOf(sf.text, node.getStart()), plan.reason, `${component}.${handler.from}${message}`);
    }
    else {
      edits.push(...plan);
      report.count(`mock ${component}.${handler.from} → ${handler.to}`);
    }
  });
  return edits;
};
