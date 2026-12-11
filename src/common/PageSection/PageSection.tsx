import styles from './PageSection.module.scss';
import { classNames } from '@helpers/classNames';
import {
  PageSectionBackground,
  PageSectionProps,
  PageSection as VanguardPageSection,
} from '@vanguard/PageSection/PageSection';
import React from 'react';

export type { PageSectionProps } from '@vanguard/PageSection/PageSection';
export { PageSectionBackground, PageSectionRoundedEdges } from '@vanguard/PageSection/PageSection';

/**
 * App-wide PageSection: Vanguard's section plus the content column cap ($content-column-width, centered). CustomerLayout's
 * `.content-column` also caps the shell to this width; this cap keeps sections correct outside that layout too
 * (e.g. inside a narrower host). Import this instead of Vanguard's PageSection.
 *
 * Under the design language a section on the flat functional ground (Vanguard's default) lets the cloud show through
 * (GEN rule 1); frosted glass, gradients and transparent sections keep their own ground.
 */
export const PageSection = (props: PageSectionProps) => {
  const { className, noDefaultPadding, background = PageSectionBackground.functionalBg } = props;
  return (
    <VanguardPageSection
      {...props}
      className={classNames(
        styles.capped,
        !noDefaultPadding && styles.columnPadding,
        background === PageSectionBackground.functionalBg && styles.cloudGround,
        className,
      )}
    />
  );
};
