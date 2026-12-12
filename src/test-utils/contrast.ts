/**
 * WCAG contrast of an element's text against what is actually painted behind it, for Storybook (browser) stories.
 *
 * The backing is composited from the element's own background up through every ancestor to the root canvas, in sRGB
 * like the browser paints: translucent fills blend, `opacity` < 1 composites its whole subtree (text included) as a
 * group, and a fully transparent chain lands on the canvas colour (`Canvas` for the root's colour scheme). Colours
 * come from computed styles, so `light-dark()`, `color-mix()`, custom properties and modern spaces (oklab, oklch,
 * lab, display-p3) are already resolved by the browser; they are converted to sRGB through relative colour syntax.
 *
 * No verdict is guessed: a background image or gradient, a blend mode, a filter, a backdrop filter, a mask or
 * `background-clip: text` anywhere on the chain throws a ContrastVerdictError naming the element and property.
 *
 * Paint outside the ancestor chain is never certified: a `::before`/`::after` on the chain that paints (fill, image,
 * shadow, border), or any other element that paints at the text, by its own box or its `::before`/`::after` (a
 * positioned sibling or layer, a portal backdrop, an overlay above), throws ContrastLayerError; `readContrastOrGlyphs` (./contrast-glyphs) then measures the
 * rendered glyphs. The text must be inside the viewport for that check. Elements with `pointer-events: none` are
 * invisible to hit testing and so to the layer check. Pseudo-element text is not measured.
 */

export type Rgba = readonly [r: number, g: number, b: number, a: number];

export type ContrastReading = {
  /** WCAG 2 contrast ratio, 1–21. */
  ratio: number;
  /** Text colour as painted over the backing, opaque sRGB. */
  text: string;
  /** Composited backing, opaque sRGB. */
  backing: string;
  /** The computed text paint before compositing (`-webkit-text-fill-color`, which defaults to `color`). */
  ink: string;
};

export type ContrastOptions = {
  /** Colour behind the root instead of the root's `Canvas` system colour. */
  canvas?: string;
};

export class ContrastVerdictError extends Error {
  override name = 'ContrastVerdictError';
}

/** Paint outside the DOM ancestor chain (a pseudo-element, a positioned layer) sits behind or over the text. */
export class ContrastLayerError extends ContrastVerdictError {
  override name = 'ContrastLayerError';
}

const describe = (node: Element) => {
  const id = node.id ? `#${node.id}` : '';
  const testId = node.getAttribute('data-testid');
  const classes =
    typeof node.className === 'string' && node.className ? `.${node.className.trim().split(/\s+/).join('.')}` : '';
  return `<${node.tagName.toLowerCase()}${id}${classes}${testId ? ` data-testid="${testId}"` : ''}>`;
};

let probe: HTMLElement | undefined;
const probeElement = () => {
  if (!probe?.isConnected) {
    probe = document.createElement('span');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.display = 'none';
    document.documentElement.append(probe);
  }
  return probe;
};

const channel = (token: string, scale: number) => {
  if (token === 'none') return 0;
  return token.endsWith('%') ? parseFloat(token) / 100 : parseFloat(token) / scale;
};

/**
 * Any CSS colour the browser can compute, as sRGB channels 0–1 and alpha 0–1. Out-of-gamut colours are clipped,
 * as Chromium does when painting to an sRGB surface. Throws on anything that is not a colour.
 */
export const toSrgb = (color: string): Rgba => {
  const element = probeElement();
  element.style.color = '';
  element.style.color = `rgb(from ${color} r g b / alpha)`;
  if (!element.style.color) throw new ContrastVerdictError(`Not a colour: ${JSON.stringify(color)}`);
  const resolved = getComputedStyle(element).color;
  const clip = (value: number) => Math.min(1, Math.max(0, value));
  const legacy = /^rgba?\(([^)]+)\)$/.exec(resolved);
  if (legacy) {
    const [r, g, b, a = '1'] = legacy[1].split(/[\s,/]+/).filter(Boolean);
    return [clip(channel(r, 255)), clip(channel(g, 255)), clip(channel(b, 255)), clip(channel(a, 1))];
  }
  const srgb = /^color\(srgb ([^)]+)\)$/.exec(resolved);
  if (srgb) {
    const [r, g, b, a = '1'] = srgb[1].split(/[\s/]+/).filter(Boolean);
    return [clip(channel(r, 1)), clip(channel(g, 1)), clip(channel(b, 1)), clip(channel(a, 1))];
  }
  throw new ContrastVerdictError(
    `Could not read ${JSON.stringify(color)} as sRGB (resolved to ${JSON.stringify(resolved)})`,
  );
};

/** WCAG 2 relative luminance of an opaque sRGB colour. */
export const relativeLuminance = ([r, g, b]: Rgba) => {
  const linear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
};

/** WCAG 2 contrast ratio between two opaque colours. */
export const contrastRatio = (a: Rgba, b: Rgba) => {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

// Premultiplied source-over, the way the browser composites layers.
type Premultiplied = [r: number, g: number, b: number, a: number];
const premultiply = ([r, g, b, a]: Rgba): Premultiplied => [r * a, g * a, b * a, a];
const over = (source: Premultiplied, backdrop: Premultiplied): Premultiplied =>
  source.map((value, index) => value + backdrop[index] * (1 - source[3])) as Premultiplied;
const fade = (layer: Premultiplied, opacity: number): Premultiplied =>
  layer.map((value) => value * opacity) as Premultiplied;
const opaque = ([r, g, b, a]: Premultiplied): Rgba => (a === 0 ? [0, 0, 0, 0] : [r / a, g / a, b / a, 1]);
const serialize = ([r, g, b]: Rgba) => `rgb(${[r, g, b].map((value) => Math.round(value * 2550) / 10).join(', ')})`;

type Layer = { fill: Rgba; opacity: number };

const blockers: Array<[property: string, allowed: (value: string) => boolean]> = [
  ['background-image', (value) => value === 'none'],
  ['mix-blend-mode', (value) => value === 'normal'],
  ['filter', (value) => value === 'none'],
  ['backdrop-filter', (value) => value === 'none'],
  ['mask-image', (value) => value === 'none'],
  ['background-clip', (value) => !value.includes('text')],
];

/** Paint layers from the root down to the element, failing loudly where no single backing colour exists. */
const layersOf = (element: Element): Layer[] => {
  const layers: Layer[] = [];
  for (let node: Element | null = element; node; node = node.parentElement) {
    const style = getComputedStyle(node);
    for (const [property, allowed] of blockers) {
      const value = style.getPropertyValue(property);
      if (value && !allowed(value)) {
        throw new ContrastVerdictError(
          `No contrast verdict: ${describe(node)} has ${property}: ${value} behind ${describe(element)}`,
        );
      }
    }
    const pseudo = paintedPseudo(node);
    if (pseudo) {
      throw new ContrastLayerError(
        `No contrast verdict: ${describe(node)}${pseudo} around ${describe(element)}; measure the rendered glyphs (readContrastOrGlyphs)`,
      );
    }
    layers.unshift({ fill: toSrgb(style.backgroundColor), opacity: parseFloat(style.opacity) });
  }
  return layers;
};

const isTransparent = (color: string) => toSrgb(color)[3] === 0;

/** What a box paints besides text, if anything: the paint that can sit behind or over someone else's text. */
const paintOf = (style: CSSStyleDeclaration): string | undefined => {
  if (!isTransparent(style.backgroundColor)) return `background-color: ${style.backgroundColor}`;
  if (style.backgroundImage !== 'none') return `background-image: ${style.backgroundImage}`;
  if (style.boxShadow !== 'none') return `box-shadow: ${style.boxShadow}`;
  for (const side of ['top', 'right', 'bottom', 'left']) {
    const width = parseFloat(style.getPropertyValue(`border-${side}-width`));
    const color = style.getPropertyValue(`border-${side}-color`);
    if (width > 0 && style.getPropertyValue(`border-${side}-style`) !== 'none' && !isTransparent(color)) {
      return `border-${side}: ${width}px ${color}`;
    }
  }
  return undefined;
};

/** `::before`/`::after` of `node` that paints besides text, as "::before paints <what>"; pseudo-elements are never hit-tested. */
const paintedPseudo = (node: Element): string | undefined => {
  for (const pseudo of ['::before', '::after'] as const) {
    const generated = getComputedStyle(node, pseudo);
    if (['none', 'normal'].includes(generated.content) || generated.display === 'none') continue;
    if (generated.visibility !== 'visible' || parseFloat(generated.opacity) === 0) continue;
    const paint = paintOf(generated);
    if (paint) return `${pseudo} paints ${paint}`;
  }
  return undefined;
};

/**
 * Hit-tests the text box (centre and four inner points) and refuses a verdict when an element that is neither an
 * ancestor nor a descendant of `element` paints there, below the text (positioned backing) or above it (overlay).
 */
const checkLayersAtText = (element: Element) => {
  const rect = element.getBoundingClientRect();
  const view = element.ownerDocument.defaultView!;
  const points = [
    [0.5, 0.5],
    [0.25, 0.25],
    [0.75, 0.25],
    [0.25, 0.75],
    [0.75, 0.75],
  ]
    .map(([x, y]) => [rect.left + rect.width * x, rect.top + rect.height * y] as const)
    .filter(([x, y]) => x >= 0 && y >= 0 && x < view.innerWidth && y < view.innerHeight);
  if (!points.length) {
    throw new ContrastVerdictError(
      `No contrast verdict: ${describe(element)} is outside the viewport (scroll it into view)`,
    );
  }
  for (const [x, y] of points) {
    for (const node of element.ownerDocument.elementsFromPoint(x, y)) {
      if (node === element || node.contains(element) || element.contains(node)) continue;
      const style = getComputedStyle(node);
      if (parseFloat(style.opacity) === 0) continue;
      // The element's own box, or a pseudo-element it generates (a transparent layer can carry a painted ::before).
      const paint = paintOf(style);
      const pseudo = paint ? undefined : paintedPseudo(node);
      if (paint || pseudo) {
        throw new ContrastLayerError(
          `No contrast verdict: ${describe(node)}${pseudo ?? ` paints ${paint}`} at the text of ${describe(element)} outside its ancestor chain; measure the rendered glyphs (readContrastOrGlyphs)`,
        );
      }
    }
  }
};

const composite = (canvas: Rgba, layers: Layer[], text?: Rgba): Rgba => {
  // Each opacity < 1 opens a group that paints from transparent and is faded onto its parent when it closes.
  const groups: Array<{ paint: Premultiplied; opacity: number }> = [{ paint: premultiply(canvas), opacity: 1 }];
  for (const { fill, opacity } of layers) {
    if (opacity < 1) groups.push({ paint: [0, 0, 0, 0], opacity });
    const top = groups[groups.length - 1];
    top.paint = over(premultiply(fill), top.paint);
  }
  if (text) {
    const top = groups[groups.length - 1];
    top.paint = over(premultiply(text), top.paint);
  }
  while (groups.length > 1) {
    const { paint, opacity } = groups.pop()!;
    const parent = groups[groups.length - 1];
    parent.paint = over(fade(paint, opacity), parent.paint);
  }
  return opaque(groups[0].paint);
};

const rootCanvas = () => {
  const element = probeElement();
  element.style.color = 'Canvas';
  return getComputedStyle(element).color;
};

/** Contrast of `element`'s text over its composited backing. Throws ContrastVerdictError when there is no verdict. */
export const readContrast = (element: Element, { canvas }: ContrastOptions = {}): ContrastReading => {
  if (!element.isConnected) throw new ContrastVerdictError(`${describe(element)} is not in the document`);
  const style = getComputedStyle(element);
  if (style.visibility !== 'visible' || style.display === 'none') {
    throw new ContrastVerdictError(
      `${describe(element)} is not painted (display: ${style.display}, visibility: ${style.visibility})`,
    );
  }
  const ink = style.getPropertyValue('-webkit-text-fill-color') || style.color;
  const layers = layersOf(element);
  checkLayersAtText(element);
  const base = toSrgb(canvas ?? rootCanvas());
  if (base[3] < 1) throw new ContrastVerdictError(`The canvas colour must be opaque, got ${canvas ?? rootCanvas()}`);
  const backing = composite(base, layers);
  const text = composite(base, layers, toSrgb(ink));
  return { ratio: contrastRatio(text, backing), text: serialize(text), backing: serialize(backing), ink };
};
