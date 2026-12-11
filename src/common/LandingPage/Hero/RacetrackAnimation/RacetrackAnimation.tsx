import styles from './RacetrackAnimation.module.scss';
import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import { translationService } from '@services/translation.service';
import { StyledSVG } from '@vanguard/StyledSVG/StyledSVG';
import React, { useMemo } from 'react';

export type RacetrackAnimationProps = {
  /** Animation duration in seconds for each racer */
  durations?: {
    slow?: number;
    medium?: number;
    fast?: number;
  };
  className?: string;
};

type Lane = {
  outer: string;
  middle: string;
  inner: string;
};

type Racer = {
  id: string;
  width: number;
  height: number;
  xOffset: number;
  duration: number;
  laneId: string;
  color: string;
  textColor: string;
  label: string;
};

/** SVG viewBox dimensions */
const VIEWBOX = {
  width: 1335,
  height: 688,
};

/** Default animation durations (in seconds) */
const DEFAULT_DURATIONS = {
  slow: 31.25,
  medium: 18.75,
  fast: 7.8125,
};

/** Racer image dimensions and positioning */
const RACER_CONFIG = { width: 100, height: 78 };

/**
 * Offset in local (path-rotated) space to center racers in their lanes.
 */
const LANE_CENTER_OFFSET = 27;

/**
 * Complete track paths including all 6 concentric oval rings.
 * Each ring is a closed path (M...Z) that forms the track lanes.
 */
const TRACKS_D =
  'M991 0C1180.99 7.28033e-06 1335 154.014 1335 344C1335 533.986 1180.99 688 991 688H344C154.014 688 0 533.986 0 344C0 154.014 154.014 7.28033e-06 344 0H991ZM349 54C186.628 54 55 185.628 55 348C55 510.372 186.628 642 349 642H984C1146.37 642 1278 510.372 1278 348C1278 185.628 1146.37 54 984 54H349ZM987.5 91C1128.61 91 1243 205.391 1243 346.5C1243 487.609 1128.61 602 987.5 602H348.5C207.391 602 93 487.609 93 346.5C93 205.391 207.391 91 348.5 91H987.5ZM347 145C235.991 145 146 234.991 146 346C146 457.009 235.991 547 347 547H987C1098.01 547 1188 457.009 1188 346C1188 234.991 1098.01 145 987 145H347ZM984 182C1075.68 182 1150 256.321 1150 348C1150 439.679 1075.68 514 984 514H348C256.321 514 182 439.679 182 348C182 256.321 256.321 182 348 182H984ZM349.5 232C287.368 232 237 282.368 237 344.5C237 406.632 287.368 457 349.5 457H983.5C1045.63 457 1096 406.632 1096 344.5C1096 282.368 1045.63 232 983.5 232H349.5Z';

/**
 * Extracts individual closed subpaths (M...Z) from a compound SVG path string.
 * Used to separate the 6 concentric track rings.
 */
function extractClosedSubpaths(pathData: string): string[] {
  const matches = pathData.match(/M[^M]*?Z/g);
  return matches ?? [];
}

/**
 * Extracts the three lane paths from the track rings.
 * Uses rings at indices 1, 3, 5 (inner edges) with y-offset for centering.
 */
function extractLanePaths(trackPath: string): Lane {
  const rings = extractClosedSubpaths(trackPath);

  return {
    outer: rings[1] ?? '', // 2nd ring - outer lane
    middle: rings[3] ?? '', // 4th ring - middle lane
    inner: rings[5] ?? '', // 6th ring - inner lane (fastest)
  };
}

/**
 * RacetrackAnimation
 *
 * Displays an animated racetrack with three racers (organic, competitors, your ads)
 * racing at different speeds in concentric oval lanes.
 *
 * The racers demonstrate that "Your Ads" (innermost lane) is faster than competitors.
 */
export const RacetrackAnimation: React.FC<RacetrackAnimationProps> = (props: RacetrackAnimationProps) => {
  const { durations, className } = props;
  const { SvgIcon: tracksSrc } = useDynamicImport('landingpage/tracks.svg');
  const { SvgIcon: mouseRacer } = useDynamicImport('landingpage/mouse-racer.svg');

  // Animation durations
  const slowDuration = durations?.slow ?? DEFAULT_DURATIONS.slow;
  const mediumDuration = durations?.medium ?? DEFAULT_DURATIONS.medium;
  const fastDuration = durations?.fast ?? DEFAULT_DURATIONS.fast;

  // Extract lane paths from track rings
  const lanes = useMemo(() => extractLanePaths(TRACKS_D), []);

  // Verify all lanes are valid before animating
  const canAnimate = Boolean(lanes.outer && lanes.middle && lanes.inner);

  // Racer configuration
  const racers: Racer[] = useMemo(
    () => [
      {
        id: 'organic',
        width: RACER_CONFIG.width,
        height: RACER_CONFIG.height,
        xOffset: -RACER_CONFIG.width / 2,
        duration: slowDuration,
        laneId: 'outerLane',
        color: 'var(--n500)',
        textColor: 'var(--n100)',
        label: 'SEO Organic',
      },
      {
        id: 'competitors',
        width: RACER_CONFIG.width,
        height: RACER_CONFIG.height,
        xOffset: -RACER_CONFIG.width / 2,
        duration: mediumDuration,
        laneId: 'middleLane',
        color: 'var(--a1-500)',
        textColor: 'var(--a1-100)',
        label: 'Competitors',
      },
      {
        id: 'your-ads',
        width: RACER_CONFIG.width,
        height: RACER_CONFIG.height,
        xOffset: -RACER_CONFIG.width / 2,
        duration: fastDuration,
        laneId: 'innerLane',
        color: 'var(--p500)',
        textColor: 'var(--p100)',
        label: 'Your ads',
      },
    ],
    [slowDuration, mediumDuration, fastDuration],
  );

  return (
    <div className={`${styles.root} ${className ?? ''}`}>
      <svg className={styles.trackSvg} viewBox={`0 0 ${VIEWBOX.width} ${VIEWBOX.height}`}>
        {/* Definitions */}
        <defs>
          {/* Lane paths for animation */}
          {canAnimate && (
            <>
              <path id="outerLane" d={lanes.outer} />
              <path id="middleLane" d={lanes.middle} />
              <path id="innerLane" d={lanes.inner} />
            </>
          )}
        </defs>

        {/* Track background - use the actual SVG file */}
        <image href={tracksSrc} width={VIEWBOX.width} height={VIEWBOX.height} />

        {/* Animated racers */}
        {canAnimate && (
          <g>
            {racers.map((racer) => (
              <g key={racer.id}>
                <g>
                  <animateMotion dur={`${racer.duration}s`} repeatCount="indefinite" rotate="auto">
                    <mpath href={`#${racer.laneId}`} />
                  </animateMotion>

                  <g transform={`translate(${racer.xOffset} ${-racer.height / 2 + LANE_CENTER_OFFSET})`}>
                    <StyledSVG src={mouseRacer} width={racer.width} height={racer.height} color={racer.color} />
                    <rect x={0} y={-28} width={racer.width} height={20} rx={10} fill={racer.color} />
                    <text
                      x={racer.width / 2}
                      y={-18}
                      textAnchor={'middle'}
                      dominantBaseline={'middle'}
                      fontSize={14}
                      fontWeight={900}
                      fill={racer.textColor}
                    >
                      {translationService.get(racer.label).value}
                    </text>
                  </g>
                </g>
              </g>
            ))}
          </g>
        )}
      </svg>
    </div>
  );
};
