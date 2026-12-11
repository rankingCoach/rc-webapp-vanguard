// @ts-nocheck
// rc-webapp's Vitest setup installs these browser APIs globally (src/__mocks__/vitest/browser-api.mock.ts); Vanguard's
// setup does not, and jsdom has no SVG geometry. Imported first by the AgentFace specs.
import { vi } from 'vitest';

Object.defineProperty(window, 'matchMedia', {
  configurable: true,
  writable: true,
  value: vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

Object.defineProperty(SVGElement.prototype, 'getScreenCTM', {
  configurable: true,
  value: vi.fn(() => ({
    a: 1,
    b: 0,
    c: 0,
    d: 1,
    e: 0,
    f: 0,
    inverse: vi.fn(() => ({
      a: 1,
      b: 0,
      c: 0,
      d: 1,
      e: 0,
      f: 0,
    })),
  })),
});

Object.defineProperty(SVGElement.prototype, 'getBBox', {
  configurable: true,
  value: vi.fn(() => ({
    x: 0,
    y: 0,
    width: 0,
    height: 0,
  })),
});

Object.defineProperty(SVGElement.prototype, 'getComputedTextLength', {
  configurable: true,
  value: vi.fn(() => 0),
});

// jsdom implements no SVG path geometry, so a component that measures its own path throws on mount rather
// than failing an assertion. AgentFace does exactly that (useAnimationLoop reads the mouth path to place the
// arrowhead), which makes these two the price of rendering it — or anything containing it — in a spec.
Object.defineProperty(SVGElement.prototype, 'getTotalLength', {
  configurable: true,
  value: vi.fn(() => 0),
});

Object.defineProperty(SVGElement.prototype, 'getPointAtLength', {
  configurable: true,
  value: vi.fn(() => ({ x: 0, y: 0 })),
});

const createSvgMatrix = () => ({
  a: 1,
  b: 0,
  c: 0,
  d: 1,
  e: 0,
  f: 0,
  multiply: vi.fn(() => createSvgMatrix()),
  inverse: vi.fn(() => createSvgMatrix()),
  translate: vi.fn(() => createSvgMatrix()),
  scale: vi.fn(() => createSvgMatrix()),
  rotate: vi.fn(() => createSvgMatrix()),
  skewX: vi.fn(() => createSvgMatrix()),
  skewY: vi.fn(() => createSvgMatrix()),
});

const createSvgPoint = () => ({
  x: 0,
  y: 0,
  matrixTransform: vi.fn(() => ({ x: 0, y: 0 })),
});

Object.defineProperty(SVGElement.prototype, 'createSVGMatrix', {
  configurable: true,
  value: vi.fn(createSvgMatrix),
});

Object.defineProperty(SVGSVGElement.prototype, 'createSVGMatrix', {
  configurable: true,
  value: vi.fn(createSvgMatrix),
});

Object.defineProperty(SVGElement.prototype, 'createSVGPoint', {
  configurable: true,
  value: vi.fn(createSvgPoint),
});

Object.defineProperty(SVGSVGElement.prototype, 'createSVGPoint', {
  configurable: true,
  value: vi.fn(createSvgPoint),
});
