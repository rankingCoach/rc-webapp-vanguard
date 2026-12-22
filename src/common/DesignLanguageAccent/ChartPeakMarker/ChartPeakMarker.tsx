import styles from './ChartPeakMarker.module.scss';
import { classNames } from '@helpers/classNames';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { Text } from '@vanguard/Text/Text';
import { ACCENT_PILL_LABELS, AccentPillKind } from '../AccentPill/accent-pill-labels';

export interface ChartPeakMarkerProps {
  /** The point's x in px from the left edge of the chart's positioned box (`position: relative`). */
  left: number;
  /** The point's y in px from the top edge of that box. */
  top: number;
  /** The pill's word; default "Best result" ("Bestwert"). */
  kind?: AccentPillKind;
  className?: string;
  testId?: string;
}

/**
 * The one annotated point of a chart (board GST-33 `.hi-peak`): a 10 px `--agent-accent` dot with a
 * `--agent-accent-dark` ring, centred on the point, and the accent pill 4 px above it. For a chart drawn by RC
 * itself (SVG, d3, canvas) that knows the pixel position of its point; an ApexCharts chart (LineChart, Vanguard's
 * charts, the agents kit's ApexChart) takes `useChartPeakApexAnnotations` instead. One per chart; the series stay
 * petrol, violet and cyan. Renders nothing while the design language is off.
 */
export const ChartPeakMarker = (props: ChartPeakMarkerProps) => {
  const { left, top, kind = 'bestResult', className, testId } = props;
  const designLanguage = useHasDesignLanguageAttribute();

  if (!designLanguage) {
    return null;
  }

  return (
    <span
      className={classNames(styles.peak, className)}
      style={{ left, top }}
      data-slot="chart-peak-marker"
      data-testid={testId}
    >
      <span className={styles.pill}>
        <Text className={styles.label}>{ACCENT_PILL_LABELS[kind]}</Text>
      </span>
      <i className={styles.dot} aria-hidden="true" />
    </span>
  );
};
