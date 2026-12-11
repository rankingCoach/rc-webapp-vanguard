import { classNames } from '@helpers/classNames';
import React, { CSSProperties, SVGProps } from 'react';
import SVG from './InlineSvg.tsx';

export type RcSvgProps = SVGProps<unknown> & {
  hovercolor?: string;
  testid?: string;
  src?: string;
  fillOpacity?: string;
  backgroundcolor?: string;
  backgroundrepeat?: string;
  // filter?: number;
};

/**
 * Inline SVG painted by static rules (StyledSVG.compat.scss, appended last to vanguard.css like the runtime styles it
 * replaces) and per-instance custom properties. Each rule carries its own class, added only when its prop is set: the
 * former styled-components template emitted `width: undefinedpx` / `fill: ;` for unset props, which browsers drop, so
 * an unset prop must leave no declaration at all. `filter` was emitted as invalid CSS and never applied; it still
 * reaches the element only as an attribute.
 */
/**
 * Accepted props, as with the former styled(InlineSvg): the InlineSvg props plus RcSvgProps. The former export was
 * untyped (`any`, .472), so consumers pass an optional `src` and a numeric `fillOpacity` (rc-webapp BundleBadge,
 * FrequencySelectOption): both stay accepted (the runtime already handled them: `String(fillOpacity)`; `src` as before).
 */
export type StyledSVGProps = Omit<React.ComponentProps<typeof SVG>, 'src'> &
  Omit<RcSvgProps, 'fillOpacity'> & { src?: string; fillOpacity?: number | string };

export const StyledSVG = (props: StyledSVGProps) => {
  const { testid, width, color, fillOpacity, backgroundcolor, backgroundrepeat, hovercolor, className, style } = props;
  const set = (v: unknown) => v !== undefined && v !== null;
  const vars: Record<string, string> = {};
  if (set(width)) vars['--vg-svg-size'] = `${width}px`;
  if (set(color)) vars['--vg-svg-fill'] = String(color);
  if (set(fillOpacity)) vars['--vg-svg-fill-opacity'] = String(fillOpacity);
  if (set(backgroundcolor)) vars['--vg-svg-rect-fill'] = String(backgroundcolor);
  if (set(backgroundrepeat)) vars['--vg-svg-repeat'] = String(backgroundrepeat);
  if (set(hovercolor)) vars['--vg-svg-hover-fill'] = String(hovercolor);
  return (
    <SVG
      data-slot="styled-svg"
      {...(props as unknown as React.ComponentProps<typeof SVG>)}
      data-testid={testid}
      // @helpers/classNames is a plain join: only real tokens may reach it (no `false`, no empty entries).
      className={classNames(
        ...[
          'vg-styled-svg',
          set(width) ? 'vg-styled-svg--size' : undefined,
          set(color) ? 'vg-styled-svg--fill' : undefined,
          set(fillOpacity) ? 'vg-styled-svg--fill-opacity' : undefined,
          set(backgroundcolor) ? 'vg-styled-svg--rect-fill' : undefined,
          set(backgroundrepeat) ? 'vg-styled-svg--repeat' : undefined,
          set(hovercolor) ? 'vg-styled-svg--hover-fill' : undefined,
          className || undefined,
        ].filter((c): c is string => !!c),
      )}
      style={{ ...(vars as CSSProperties), ...style }}
    />
  );
};
