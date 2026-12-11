import { useMemo } from 'react';

export interface QrCodeSvgProps {
  /** `1` = a dark module, row by row from the top, without the quiet zone. */
  moduleRows: readonly string[];
  /** The accessible name, already translated. */
  ariaLabel: string;
  className?: string;
  testId?: string;
}

/** One module of margin around the code — the surface it sits on continues the quiet zone beyond it. */
export const QR_CODE_QUIET_ZONE_MODULES = 1;

/** One `M x y h1 v1 h-1 z` square per dark module, merged into a single path so the code is one DOM node. */
export const buildQrCodeModulesPath = (moduleRows: readonly string[]): string =>
  moduleRows
    .map((moduleRow, rowIndex) =>
      [...moduleRow]
        .map((module, columnIndex) => (module === '1' ? `M${columnIndex} ${rowIndex}h1v1h-1z` : ''))
        .join(''),
    )
    .join('');

/**
 * A QR code drawn as one SVG path in `currentColor`, so the surface decides the colour: dark on light, or light modules
 * on a dark surface (an inverted code, which phone cameras read). The caller sizes it through `className`.
 */
export const QrCodeSvg = (props: QrCodeSvgProps) => {
  const { moduleRows, ariaLabel, className, testId } = props;
  const modulesPath = useMemo(() => buildQrCodeModulesPath(moduleRows), [moduleRows]);
  const viewBoxSize = moduleRows.length + 2 * QR_CODE_QUIET_ZONE_MODULES;

  return (
    <svg
      data-slot="qr-code-svg"
      className={className}
      viewBox={`${-QR_CODE_QUIET_ZONE_MODULES} ${-QR_CODE_QUIET_ZONE_MODULES} ${viewBoxSize} ${viewBoxSize}`}
      shapeRendering="crispEdges"
      role="img"
      data-testid={testId}
      aria-label={ariaLabel}
    >
      <path d={modulesPath} fill="currentColor" />
    </svg>
  );
};
