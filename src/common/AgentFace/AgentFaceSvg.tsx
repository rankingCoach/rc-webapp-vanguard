import styles from './AgentFace.module.scss';
import type { PointerEvent as ReactPointerEvent } from 'react';
import React from 'react';
import { BADGE_PATH, SQ } from './geometry';
import { VOICE_BARS, voiceBarPath } from './useVoiceBars';

interface AgentFaceSvgProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
  eyeRef: React.RefObject<SVGPathElement | null>;
  eyeTrackRef: React.RefObject<SVGGElement | null>;
  mouthCurveRef: React.RefObject<SVGPathElement | null>;
  mouthArrowRef: React.RefObject<SVGPathElement | null>;
  mouthCheckmarkRef: React.RefObject<SVGPathElement | null>;
  voiceBarRefs: React.RefObject<(SVGPathElement | null)[]>;
  ptRefs: [
    React.RefObject<SVGRectElement | null>,
    React.RefObject<SVGRectElement | null>,
    React.RefObject<SVGRectElement | null>,
    React.RefObject<SVGRectElement | null>,
  ];
  gradId: string;
  stageCn: string;
  startDrag: (i: number) => (e: ReactPointerEvent) => void;
}

/**
 * Pure presentational SVG for AgentFace.
 * Receives all refs and handlers from the orchestrator — contains no state,
 * no effects, and no business logic.
 */
export const AgentFaceSvg = (props: AgentFaceSvgProps) => {
  const {
    svgRef,
    eyeRef,
    eyeTrackRef,
    mouthCurveRef,
    mouthArrowRef,
    mouthCheckmarkRef,
    voiceBarRefs,
    ptRefs,
    gradId,
    stageCn,
    startDrag,
  } = props;

  return (
    <svg
      ref={svgRef}
      className={stageCn}
      viewBox="-25 -25 302 299"
      width="100%"
      height="100%"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        {/* Radial gradient — stops themed via .gradStart / .gradEnd CSS classes
           reading --agent-face-gradient-start / --agent-face-gradient-end. */}
        <radialGradient
          id={gradId}
          cx="0.8078"
          cy="0.84"
          r="1.555"
          fx="0.8078"
          fy="0.84"
          gradientUnits="objectBoundingBox"
          gradientTransform={`translate(0.8078,0.84) scale(1,0.655) translate(-0.8078,-0.84)`}
        >
          <stop offset="21.63%" className={styles.gradStart} />
          <stop offset="100%" className={styles.gradEnd} />
        </radialGradient>
        {/* Success circle uses a fixed green gradient */}
        <radialGradient
          id={`${gradId}-s`}
          cx="0.8078"
          cy="0.84"
          r="1.555"
          fx="0.8078"
          fy="0.84"
          gradientUnits="objectBoundingBox"
          gradientTransform={`translate(0.8078,0.84) scale(1,0.655) translate(-0.8078,-0.84)`}
        >
          <stop offset="21.63%" stopColor="#0a7203" />
          <stop offset="100%" stopColor="#18ff14" />
        </radialGradient>
      </defs>

      {/* 1. ARROW BODY */}
      <path
        className={styles.body}
        fill={`url(#${gradId})`}
        fillRule="evenodd"
        clipRule="evenodd"
        d="M125.963 0C129.206 3.99514e-06 132.408 0.728639 135.327 2.12988C138.246 3.53113 140.808 5.56947 142.819 8.0918C195.515 74.1619 217.475 112.261 248.916 190.509C252.038 198.283 252.75 206.804 250.962 214.981C249.173 223.159 244.965 230.623 238.875 236.417C232.785 242.211 225.09 246.074 216.774 247.511C208.458 248.947 199.898 247.892 192.19 244.481L134.794 219.076C128.906 216.471 123.019 216.471 117.132 219.076L59.7351 244.481C52.0269 247.892 43.4672 248.947 35.1511 247.511C26.8351 246.074 19.1405 242.211 13.0505 236.417C6.96052 230.623 2.75215 223.159 0.963608 214.981C-0.824923 206.804 -0.112912 198.283 3.00951 190.509C34.4501 112.261 56.4099 74.1619 109.106 8.0918C111.118 5.56946 113.679 3.53113 116.598 2.12988C119.518 0.728635 122.719 0 125.963 0Z"
      />

      {/* 1b. BADGE — thinking only: 9-bumped rounded star, CCW spin */}
      <g className={styles.badgeSpin}>
        <path className={styles.bodyBadge} fill={`url(#${gradId})`} d={BADGE_PATH} />
      </g>

      {/* 1c. CIRCLE — success only: plain circle, green gradient, no spin */}
      <circle className={styles.bodyCircle} fill={`url(#${gradId}-s)`} cx="126" cy="140" r="112" />

      {/* 2. original filled mouth (hidden in morph) */}
      <path
        className={styles.mouth}
        d="M178.028 131.891C177.182 131.843 176.395 131.898 175.76 131.971C174.491 132.115 173.169 132.41 171.972 132.725C169.545 133.363 166.77 134.314 164.268 135.238C161.729 136.176 159.3 137.15 157.518 137.884C156.624 138.252 155.885 138.564 155.366 138.784C155.107 138.894 154.902 138.983 154.76 139.044C154.689 139.074 154.633 139.099 154.594 139.115C154.575 139.123 154.559 139.13 154.549 139.135C154.544 139.137 154.539 139.138 154.536 139.14L154.531 139.143L154.529 139.144C150.732 140.796 148.993 145.213 150.645 149.011C152.246 152.69 156.442 154.438 160.155 153.041L160.513 152.896C160.514 152.895 160.517 152.894 160.519 152.893C160.526 152.89 160.536 152.885 160.551 152.879C160.58 152.866 160.627 152.846 160.688 152.819C160.777 152.781 160.899 152.728 161.05 152.664C156.563 160.141 151.645 164.833 146.869 167.699C141.248 171.072 135.338 172.213 129.593 171.92C123.778 171.623 118.145 169.847 113.417 167.406C108.591 164.915 105.259 162.021 103.733 160.007C100.994 156.391 95.8419 155.681 92.2263 158.42C88.6113 161.159 87.9009 166.309 90.6394 169.925C94.0315 174.403 99.5273 178.721 105.883 182.002C112.336 185.333 120.238 187.89 128.755 188.325C137.344 188.764 146.568 187.037 155.322 181.783C162.797 177.297 169.569 170.454 175.264 160.895L175.275 161.021L175.316 161.404C175.844 165.336 179.37 168.205 183.368 167.874C187.495 167.532 190.564 163.907 190.221 159.779L190.202 159.55C190.19 159.411 190.172 159.212 190.148 158.961C190.101 158.458 190.03 157.742 189.936 156.875C189.749 155.148 189.463 152.784 189.075 150.272C188.691 147.788 188.183 145.019 187.532 142.528C186.977 140.406 186.021 137.222 184.208 134.904C183.495 133.994 182.581 133.261 181.539 132.762L181.275 132.64C179.958 132.064 178.743 131.931 178.028 131.891Z"
      />

      {/* unified 4-point mouth curve + standalone arrowhead (orbit together in thinking) */}
      <g className={styles.mouthGroup}>
        <path
          ref={mouthCurveRef}
          className={styles.mouthCurve}
          fill="none"
          strokeWidth="18"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M98.0 167.0 C103.0 169.0 118.8 178.2 128.0 179.0 C137.2 179.8 145.7 177.2 153.0 172.0 C160.3 166.8 168.8 152.0 172.0 148.0"
        />
        <path
          ref={mouthArrowRef}
          className={styles.mouthArrow}
          fill="none"
          strokeWidth="18"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M158 145 L177 140 L182 158"
        />
        <path
          ref={mouthCheckmarkRef}
          className={styles.mouthCheckmark}
          fill="none"
          strokeWidth="18"
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M 119 180 L 168 148"
        />
      </g>

      {/* voice only: four sound-meter bars in the face's colour, heights driven by useVoiceBars */}
      <g aria-hidden="true">
        {VOICE_BARS.map(([x, least], barIndex) => (
          <path
            key={x}
            ref={(element) => {
              voiceBarRefs.current[barIndex] = element;
            }}
            className={styles.voiceBar}
            fill="none"
            strokeWidth="18"
            strokeLinecap="round"
            d={voiceBarPath(x, least)}
          />
        ))}
      </g>

      {/* 3. EYE (group handles the cursor-follow translation) */}
      <g ref={eyeTrackRef}>
        <path
          ref={eyeRef}
          className={styles.eye}
          d="M74.3347 115.696C66.057 115.697 59.3464 122.348 59.3464 130.554C59.3466 138.759 66.0571 145.411 74.3347 145.411C82.6124 145.411 89.3238 138.759 89.324 130.554C89.324 122.348 82.6126 115.696 74.3347 115.696Z"
        />
      </g>

      {/* DEBUG overlay: the 4 draggable mouth points */}
      <g className={styles.overlay}>
        {ptRefs.map((ref, i) => (
          <rect key={i} ref={ref} width={SQ} height={SQ} onPointerDown={startDrag(i)} />
        ))}
      </g>
    </svg>
  );
};
