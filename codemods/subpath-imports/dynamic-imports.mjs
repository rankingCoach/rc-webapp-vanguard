import { ts } from '../lib/common.mjs';

const unwrap = (node) => ts.skipOuterExpressions(node, ts.OuterExpressionKinds.Parentheses);

/** Match `import(pkg).then(m => m.Export)` and objects that only project such exports. */
export const projectedSubpath = (node, { map, ambiguous }) => {
  const then = node.parent;
  if (node.arguments.length !== 1 || !ts.isPropertyAccessExpression(then) || then.expression !== node ||
      then.name.text !== 'then' || then.questionDotToken) return undefined;
  const call = then.parent;
  if (!ts.isCallExpression(call) || call.expression !== then || call.arguments.length !== 1 || call.questionDotToken)
    return undefined;
  const fn = unwrap(call.arguments[0]);
  if (!ts.isArrowFunction(fn) || fn.parameters.length !== 1 || ts.isBlock(fn.body)) return undefined;
  const parameter = fn.parameters[0];
  if (!ts.isIdentifier(parameter.name) || parameter.dotDotDotToken || parameter.initializer || parameter.type)
    return undefined;
  const moduleName = parameter.name.text;
  const subpathOf = (expression) => {
    const read = unwrap(expression);
    if (!ts.isPropertyAccessExpression(read) || read.questionDotToken ||
        !ts.isIdentifier(read.expression) || read.expression.text !== moduleName || !ts.isIdentifier(read.name) ||
        ambiguous.has(read.name.text)) return undefined;
    return map.get(read.name.text);
  };
  const body = unwrap(fn.body);
  if (!ts.isObjectLiteralExpression(body)) return subpathOf(body);
  const subpaths = body.properties.map((prop) =>
    ts.isPropertyAssignment(prop) && !ts.isComputedPropertyName(prop.name) ? subpathOf(prop.initializer) : undefined,
  );
  const [first] = subpaths;
  return first && subpaths.every((subpath) => subpath === first) ? first : undefined;
};
