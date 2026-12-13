export interface BarBox {
  x1: number;
  x2: number;
  yTop: number;
  yBase: number;
}

export const BAR_CORNER_RADIUS = 8;

const SAME_COLUMN_TOLERANCE = 0.5;
const SUPPORTED_PATH_COMMANDS = /[MLQZz]/g;
const COORDINATE_SEPARATORS = /[\s,]+/;

export const parseBarBox = (pathTo: string | null): BarBox | null => {
  const coordinates = (pathTo ?? '')
    .replace(SUPPORTED_PATH_COMMANDS, ' ')
    .split(COORDINATE_SEPARATORS)
    .filter(Boolean)
    .map(Number);
  if (coordinates.length < 2 || coordinates.length % 2 !== 0 || !coordinates.every(Number.isFinite)) return null;
  const xs = coordinates.filter((_, index) => index % 2 === 0);
  const ys = coordinates.filter((_, index) => index % 2 === 1);
  return { x1: Math.min(...xs), x2: Math.max(...xs), yTop: Math.min(...ys), yBase: Math.max(...ys) };
};

export const isVisibleSegment = (box: BarBox | null): box is BarBox => box !== null && box.yBase > box.yTop;

export const groupColumns = (boxes: BarBox[]): BarBox[] => {
  const columns: BarBox[] = [];
  const segments = [...boxes].sort((a, b) => a.x1 - b.x1);
  for (const box of segments) {
    const last = columns[columns.length - 1];
    if (last && box.x1 - last.x1 <= SAME_COLUMN_TOLERANCE) {
      columns[columns.length - 1] = {
        x1: last.x1,
        x2: Math.max(last.x2, box.x2),
        yTop: Math.min(last.yTop, box.yTop),
        yBase: Math.max(last.yBase, box.yBase),
      };
    } else {
      columns.push(box);
    }
  }
  return columns;
};

export const buildRoundedTopPath = ({ x1, x2, yTop, yBase }: BarBox): string => {
  const radius = Math.min(BAR_CORNER_RADIUS, (x2 - x1) / 2, yBase - yTop);
  return [
    `M ${x1} ${yBase}`,
    `L ${x1} ${yTop + radius}`,
    `Q ${x1} ${yTop} ${x1 + radius} ${yTop}`,
    `L ${x2 - radius} ${yTop}`,
    `Q ${x2} ${yTop} ${x2} ${yTop + radius}`,
    `L ${x2} ${yBase}`,
    'Z',
  ].join(' ');
};
