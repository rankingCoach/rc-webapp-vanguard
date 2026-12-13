export interface IntegerYAxis {
  min: 0;
  max: number;
  tickAmount: number;
}

const EMPTY_AXIS: IntegerYAxis = { min: 0, max: 4, tickAmount: 4 };
const MAX_TICKS = 6;

// nice step candidates × 10^k. 2.5 only usable when k>=1 (keeps step an integer).
const niceStep = (rough: number): number => {
  if (rough <= 1) return 1;
  const k = Math.floor(Math.log10(rough));
  const pow = 10 ** k;
  const candidates = k >= 1 ? [1, 2, 2.5, 5, 10] : [1, 2, 5, 10];
  for (const c of candidates) {
    const step = c * pow;
    if (step >= rough) return step;
  }
  return 10 * pow;
};

export const computeIntegerYAxis = (dataMax: number): IntegerYAxis => {
  if (!Number.isFinite(dataMax) || dataMax <= 0) return { ...EMPTY_AXIS };
  const ceiled = Math.ceil(dataMax);
  if (ceiled <= 4) return { min: 0, max: ceiled, tickAmount: ceiled };

  let step = niceStep(Math.max(ceiled / MAX_TICKS, 1));
  step = Math.max(1, Math.round(step)); // guarantee integer step
  const tickAmount = Math.ceil(ceiled / step);
  return { min: 0, max: step * tickAmount, tickAmount };
};

export const computeDataMax = (series: (number | null)[][], stacked: boolean): number => {
  const clamp = (v: number | null): number => (typeof v === 'number' && v > 0 ? v : 0);
  if (!series.length) return 0;

  if (stacked) {
    const length = Math.max(...series.map((s) => s.length));
    let max = 0;
    for (let i = 0; i < length; i++) {
      let column = 0;
      for (const s of series) column += clamp(s[i]);
      if (column > max) max = column;
    }
    return max;
  }

  let max = 0;
  for (const s of series) {
    for (const v of s) {
      const c = clamp(v);
      if (c > max) max = c;
    }
  }
  return max;
};
