type StyleValue = { property: string; value: string };
type StyleRead = StyleValue & { selector: string };
export type ReaderState = 'rest' | 'hover' | 'focus';
export type Probe = {
  node: HTMLElement;
  selector: string;
  index: number;
  property: string;
  pseudo: string | null;
  state: ReaderState;
};

const focusable = 'button,input,textarea,select,a[href],[tabindex],[contenteditable]';
const svgPaintAttributes = ['fill', 'stroke', 'stop-color', 'stroke-width', 'flood-color'];
const inlineMarker = 'data-standalone-knob-reader';

function splitTopLevel(source: string, separator: string) {
  const values: string[] = [];
  let start = 0;
  let depth = 0;
  let quote = '';
  for (let index = 0; index < source.length; index++) {
    const character = source[index];
    if (quote) {
      if (character === quote && source[index - 1] !== '\\') quote = '';
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      continue;
    }
    if ('([{'.includes(character)) depth++;
    if (')]}'.includes(character)) depth--;
    if (character === separator && depth === 0) {
      values.push(source.slice(start, index).trim());
      start = index + 1;
    }
  }
  values.push(source.slice(start).trim());
  return values;
}

function readDeclarations(css: string): StyleValue[] {
  return splitTopLevel(css, ';').flatMap((declaration) => {
    const separator = declaration.indexOf(':');
    if (separator < 0) return [];
    const property = declaration.slice(0, separator).trim();
    const value = declaration.slice(separator + 1);
    return value.includes('var(') ? [{ property, value }] : [];
  });
}

function collectStylesheetReads(rules: CSSRuleList, reads: StyleRead[]) {
  for (const rule of rules) {
    if (rule instanceof CSSMediaRule && !matchMedia(rule.conditionText).matches) continue;
    if (rule instanceof CSSSupportsRule && !CSS.supports(rule.conditionText)) continue;
    if (rule instanceof CSSStyleRule) {
      for (const declaration of readDeclarations(rule.style.cssText)) {
        reads.push({ selector: rule.selectorText, ...declaration });
      }
    }
    if ('cssRules' in rule) collectStylesheetReads(rule.cssRules as CSSRuleList, reads);
  }
}

function collectInlineReads(roots: HTMLElement[], reads: StyleRead[]) {
  let index = 0;
  const selector = ['[style]', ...svgPaintAttributes.map((attribute) => `[${attribute}*="var("]`)].join(',');
  for (const root of roots) {
    for (const node of [root, ...root.querySelectorAll<HTMLElement>(selector)]) {
      const declarations = readDeclarations(node.style?.cssText ?? '');
      for (const property of svgPaintAttributes) {
        const value = node.getAttribute(property);
        if (value?.includes('var(')) declarations.push({ property, value });
      }
      if (!declarations.length) continue;
      const marker = String(++index);
      node.setAttribute(inlineMarker, marker);
      for (const declaration of declarations) {
        reads.push({ selector: `[${inlineMarker}="${marker}"]`, ...declaration });
      }
    }
  }
}

export function linkReaders(roots: HTMLElement[]) {
  const reads: StyleRead[] = [];
  for (const sheet of document.styleSheets) {
    try {
      collectStylesheetReads(sheet.cssRules, reads);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'SecurityError')) throw error;
      // Cross-origin stylesheets are outside the component fixture.
    }
  }
  collectInlineReads(roots, reads);
  const byToken = new Map<string, StyleRead[]>();
  for (const declaration of reads) {
    for (const [, token] of declaration.value.matchAll(/var\(\s*(--[\w-]+)/g)) {
      const readers = byToken.get(token) ?? [];
      readers.push(declaration);
      byToken.set(token, readers);
    }
  }

  function follow(token: string, depth: number, visited: Set<string>): StyleRead[] {
    if (visited.has(token) || depth > 3) return [];
    const next = new Set(visited).add(token);
    return (byToken.get(token) ?? []).flatMap((reader) => reader.property.startsWith('--')
      ? follow(reader.property, depth + 1, next)
      : [reader]);
  }
  return (token: string) => [...new Set(follow(token, 0, new Set()))];
}

export function visible(element: Element) {
  if (!(element instanceof HTMLElement || element instanceof SVGElement)) return false;
  const bounds = element.getBoundingClientRect();
  return bounds.width > 0 && bounds.height > 0 &&
    element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
}

const pseudoPattern = /::(?:before|after|placeholder|marker)\b$/;
const switchPattern = /\[data-design-language(?:\s*=\s*(?:'[^']*'|"[^"]*"|[^\]]+))?\]/g;
const dynamicPattern = /:(?:focus-visible|focus-within|focus|hover)\b/g;

function readerState(selector: string): ReaderState {
  if (selector.includes(':hover') && !selector.includes(':not(:hover')) return 'hover';
  if (selector.includes(':focus') && !selector.includes(':not(:focus')) return 'focus';
  return 'rest';
}

export function plans(reads: StyleRead[], mount: HTMLElement, portals: HTMLElement[], state: ReaderState) {
  const probes: Probe[] = [];
  for (const { selector: selectorList, property } of reads) {
    for (const raw of splitTopLevel(selectorList, ',')) {
      if (readerState(raw) !== state) continue;
      const pseudo = raw.match(pseudoPattern)?.[0] ?? null;
      const selector = (pseudo ? raw.slice(0, -pseudo.length) : raw)
        .replace(switchPattern, '')
        .replace(dynamicPattern, '')
        .replace(/:not\(\)|:is\(\)|:where\(\)/g, '')
        .trim();
      if (!selector) continue;

      let nodes: HTMLElement[];
      try {
        nodes = [...document.querySelectorAll<HTMLElement>(selector)];
      } catch {
        continue;
      }
      const mounted = nodes.filter((node) =>
        (mount.contains(node) || portals.some((portal) => portal.contains(node))) && visible(node));
      for (const node of mounted.slice(0, 2)) {
        if (state === 'focus' && !node.matches(focusable) && !node.querySelector(focusable)) continue;
        if (probes.some((probe) => probe.node === node && probe.property === property && probe.pseudo === pseudo)) {
          continue;
        }
        probes.push({ node, selector, index: nodes.indexOf(node), property, pseudo, state });
        if (probes.length >= 10) return probes;
      }
    }
  }
  return probes;
}

const edges = ['top', 'right', 'bottom', 'left'];
const longhands: Record<string, string[]> = {
  background: ['background-color', 'background-image', 'background-size', 'background-position', 'background-repeat'],
  border: edges.flatMap((edge) => ['width', 'style', 'color'].map((property) => `border-${edge}-${property}`)),
  font: ['font-size', 'line-height', 'font-weight', 'font-family', 'font-style'],
  padding: edges.map((edge) => 'padding-' + edge),
  margin: edges.map((edge) => 'margin-' + edge),
  outline: ['outline-width', 'outline-style', 'outline-color'],
};

// Browsers serialize fully transparent colors in different color spaces. They paint the same pixel.
const transparentColor = /^(?:transparent|rgba\([^)]*,\s*0(?:\.0+)?\)|(?:rgb|hsl|lab|lch|oklab|oklch|color)\([^)]*\/\s*0(?:\.0+)?%?\))$/i;
const normalizePaint = (property: string, value: string) =>
  (/color|^(?:fill|stroke)$/.test(property) && transparentColor.test(value.trim())) ? 'transparent' : value;

export function readPaint(plan: Probe, node: HTMLElement) {
  if (plan.pseudo === '::placeholder' &&
      (node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement) &&
      (!node.placeholder || node.value)) return null;
  const style = getComputedStyle(node, plan.pseudo);
  if (['::before', '::after'].includes(plan.pseudo ?? '') && ['none', 'normal'].includes(style.content)) return null;
  const values = (longhands[plan.property] ?? [plan.property]).map((property) =>
    [property, normalizePaint(property, style.getPropertyValue(property))]);
  return values.some(([, value]) => value) ? Object.fromEntries(values) : null;
}

export function targetIdentity(node: HTMLElement) {
  const attributes = ['data-slot', 'role', 'aria-label', 'data-testid'];
  return [node.tagName, ...attributes.map((attribute) => node.getAttribute(attribute) ?? '')].join('|');
}
