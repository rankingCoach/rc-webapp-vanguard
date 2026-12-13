import { describe, expect, test } from 'vitest';
import { roundStackedColumnTops } from './round-stacked-column-tops';

const SVG_NS = 'http://www.w3.org/2000/svg';

// built with createElementNS: innerHTML would lowercase pathTo
const svgElement = (name: string, attributes: Record<string, string>, children: Element[] = []): Element => {
  const element = document.createElementNS(SVG_NS, name);
  for (const [attribute, value] of Object.entries(attributes)) {
    element.setAttribute(attribute, value);
  }
  element.append(...children);
  return element;
};

const apexBar = (pathTo: string): Element =>
  svgElement('path', { class: 'apexcharts-bar-area', 'clip-path': 'url(#gridRectMaskc1)', pathTo });

const apexBarPathTo = (x1: number, x2: number, yTop: number, yBase: number): string =>
  `M ${x1} ${yBase}L ${x1} ${yTop}Q ${x1} ${yTop} ${x1} ${yTop}L ${x2} ${yTop}Q ${x2} ${yTop} ${x2} ${yTop}L ${x2} ${yBase}z`;

const apexW = (dom: { baseEl: Element | null; elDefs: { node: Element } | null }, stacked = true) => ({
  config: { chart: { stacked } },
  globals: { cuid: 'c1', dom },
});

const renderChart = (seriesBars: Element[][], stacked = true) => {
  const defs = svgElement('defs', {});
  const groups = seriesBars.map((bars) => svgElement('g', { class: 'apexcharts-series' }, bars));
  const baseEl = document.createElement('div');
  baseEl.append(
    svgElement('svg', {}, [
      svgElement('g', { class: 'apexcharts-inner' }, [
        defs,
        svgElement('g', { class: 'apexcharts-bar-series' }, groups),
      ]),
    ]),
  );
  return { baseEl, defs, groups, w: apexW({ baseEl, elDefs: { node: defs } }, stacked) };
};

const renderTwoColumns = () =>
  renderChart([
    [apexBar(apexBarPathTo(10, 50, 60, 120)), apexBar(apexBarPathTo(70, 110, 100, 120))],
    [apexBar(apexBarPathTo(10, 50, 40, 60)), apexBar(apexBarPathTo(70, 110, 100, 100))],
  ]);

describe('roundStackedColumnTops', () => {
  test('adds one userSpaceOnUse clipPath with a rounded top per column', () => {
    const { defs, w } = renderTwoColumns();
    roundStackedColumnTops(null, w);
    const clipPath = defs.querySelector('#vg-stack-tops-c1');
    expect(clipPath.localName).toBe('clipPath');
    expect(clipPath.getAttribute('clipPathUnits')).toBe('userSpaceOnUse');
    expect(Array.from(clipPath.children, (path) => path.getAttribute('d'))).toEqual([
      'M 10 120 L 10 48 Q 10 40 18 40 L 42 40 Q 50 40 50 48 L 50 120 Z',
      'M 70 120 L 70 108 Q 70 100 78 100 L 102 100 Q 110 100 110 108 L 110 120 Z',
    ]);
  });

  test('sets clip-path url(#vg-stack-tops-<cuid>) on every series group', () => {
    const { groups, w } = renderTwoColumns();
    roundStackedColumnTops(null, w);
    expect(groups.map((group) => group.getAttribute('clip-path'))).toEqual([
      'url(#vg-stack-tops-c1)',
      'url(#vg-stack-tops-c1)',
    ]);
  });

  test('never touches the bar paths: they keep their own clip-path and get no d', () => {
    const { baseEl, w } = renderTwoColumns();
    roundStackedColumnTops(null, w);
    for (const bar of baseEl.querySelectorAll('.apexcharts-bar-area')) {
      expect(bar.getAttribute('clip-path')).toBe('url(#gridRectMaskc1)');
      expect(bar.hasAttribute('d')).toBe(false);
    }
  });

  test('replaces the clipPath with the new geometry when applied twice', () => {
    const secondBar = apexBar(apexBarPathTo(70, 110, 100, 120));
    const { defs, w } = renderChart([[apexBar(apexBarPathTo(10, 50, 60, 120)), secondBar]]);
    roundStackedColumnTops(null, w);
    secondBar.setAttribute('pathTo', apexBarPathTo(70, 110, 80, 120));
    roundStackedColumnTops(null, w);
    const clipPaths = defs.querySelectorAll('[id="vg-stack-tops-c1"]');
    expect(clipPaths).toHaveLength(1);
    expect(Array.from(clipPaths[0].children, (path) => path.getAttribute('d'))).toEqual([
      'M 10 120 L 10 68 Q 10 60 18 60 L 42 60 Q 50 60 50 68 L 50 120 Z',
      'M 70 120 L 70 88 Q 70 80 78 80 L 102 80 Q 110 80 110 88 L 110 120 Z',
    ]);
  });

  test('leaves a chart that is not stacked untouched', () => {
    const { baseEl, w } = renderChart([[apexBar(apexBarPathTo(10, 50, 60, 120))]], false);
    const before = baseEl.innerHTML;
    roundStackedColumnTops(null, w);
    expect(baseEl.innerHTML).toBe(before);
  });

  test('adds no clip when every bar is flat or unreadable', () => {
    const { baseEl, w } = renderChart([
      [
        apexBar(apexBarPathTo(10, 50, 60, 60)),
        apexBar('M NaN NaN z'),
        svgElement('path', { class: 'apexcharts-bar-area' }),
      ],
    ]);
    const before = baseEl.innerHTML;
    roundStackedColumnTops(null, w);
    expect(baseEl.innerHTML).toBe(before);
  });

  test.each([
    ['base element', { baseEl: null }],
    ['defs', { elDefs: null }],
    ['bar series', { baseEl: document.createElement('div') }],
  ])('returns without throwing when there is no %s', (_missing, override) => {
    const { baseEl, w } = renderChart([[apexBar(apexBarPathTo(10, 50, 60, 120))]]);
    const before = baseEl.innerHTML;
    expect(() => roundStackedColumnTops(null, apexW({ ...w.globals.dom, ...override }))).not.toThrow();
    expect(baseEl.innerHTML).toBe(before);
  });
});
