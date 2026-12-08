import {
  BarBox,
  buildRoundedTopPath,
  groupColumns,
  isVisibleSegment,
  parseBarBox,
} from '@helpers/charts/stacked-column-tops';

interface ApexChartW {
  config: { chart: { stacked: boolean } };
  globals: { cuid: string; dom: { baseEl: Element | null; elDefs: { node: Element } | null } };
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const SERIES_GROUPS = '.apexcharts-bar-series > .apexcharts-series';

const readColumns = (baseEl: Element): BarBox[] => {
  // pathTo is the final geometry; d can still be animating when the handler runs
  const boxes = Array.from(baseEl.querySelectorAll(`${SERIES_GROUPS} > .apexcharts-bar-area`), (bar) =>
    parseBarBox(bar.getAttribute('pathTo')),
  );
  return groupColumns(boxes.filter(isVisibleSegment));
};

const createClipPath = (clipId: string, columns: BarBox[]): SVGClipPathElement => {
  const clipPath = document.createElementNS(SVG_NS, 'clipPath');
  clipPath.setAttribute('id', clipId);
  clipPath.setAttribute('clipPathUnits', 'userSpaceOnUse');
  for (const column of columns) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', buildRoundedTopPath(column));
    clipPath.appendChild(path);
  }
  return clipPath;
};

/**
 * ApexCharts 3.35 rounds only the last visible stacked series, so a column where that series is 0 gets a square top.
 * Stacked BarChart sets borderRadius 0 and this clips each column to a rounded top, again after each SVG redraw.
 */
export const roundStackedColumnTops = (_chart: unknown, w: ApexChartW): void => {
  const { baseEl, elDefs } = w.globals.dom;
  // can run after isStacked turns off (options are merged) or after destroy(), which nulls baseEl and elDefs
  if (!w.config.chart.stacked || !baseEl || !elDefs) return;

  const columns = readColumns(baseEl);
  if (!columns.length) return;

  const clipId = `vg-stack-tops-${w.globals.cuid}`;
  const clipPath = createClipPath(clipId, columns);
  elDefs.node.querySelector(`[id="${clipId}"]`)?.remove();
  elDefs.node.appendChild(clipPath);
  for (const group of baseEl.querySelectorAll(SERIES_GROUPS)) {
    group.setAttribute('clip-path', `url(#${clipId})`);
  }
};
