import styles from './FlatPage.module.scss';
import { PageSection, PageSectionBackground, PageSectionRoundedEdges } from '@common/PageSection/PageSection';
import { classNames } from '@helpers/classNames';
import { Header, HeaderTypes } from '@vanguard/Header/Header';
import type { TextReplacements } from '@vanguard/Text/Text';
import React from 'react';
import { useVanguardBehaviour } from '../../vanguard-config/vanguard-config-context';
import { FlatPageBackLink, type FlatPageBackLinkProps } from './FlatPageBackLink/FlatPageBackLink';

export type FlatPageProps = {
  /**
   * The back button of a sub-page above the title (P21, question S13): the parent page's name and route. Shown only
   * under the design language; with the switch off the page has no back button, as today.
   */
  backLink?: FlatPageBackLinkProps;
  title?: string;
  description?: string;
  replacements?: TextReplacements;
  headerActionArea?: React.ReactNode;
  children?: React.ReactNode;
  testId?: string;
  className?: string;
  /** Centers the title (and description) over the content column instead of starting it at the left edge. */
  centeredTitle?: boolean;
};

/**
 * Page-level shell without a panel: transparent, unpadded, centered content column, section-size title.
 * Body surfaces come from cards inside (FlatPageSection groups them). Mirrors the AI Visibility page.
 */
export const FlatPage = (props: FlatPageProps) => {
  const { title, description, replacements, headerActionArea, children, testId, className, centeredTitle, backLink } =
    props;
  // behaviour knob: classic false, default look true (no config: follows the design-language attribute)
  const showBackLink = useVanguardBehaviour('flatPage.backLink');
  const backButton = backLink && showBackLink ? <FlatPageBackLink {...backLink} /> : null;

  // Vanguard's PageSection header row has no alignment option, so a centered title renders above the section instead.
  if (title && centeredTitle) {
    return (
      <div data-slot={'flat-page'} className={classNames(styles.flatPage, styles.withCenteredTitle, className)}>
        {backButton}
        <div className={styles.centeredTitle}>
          <Header
            title={title}
            description={description}
            replacements={replacements}
            type={HeaderTypes.sectionHeader}
            testId={testId}
          />
        </div>
        <PageSection
          headerActionArea={headerActionArea}
          roundedEdges={PageSectionRoundedEdges.top}
          background={PageSectionBackground.transparent}
          noDefaultPadding
          testId={testId}
        >
          {children}
        </PageSection>
      </div>
    );
  }

  return (
    <div data-slot={'flat-page'} className={classNames(styles.flatPage, !title && styles.withoutTitle, className)}>
      {backButton}
      {title ? (
        <PageSection
          title={title}
          description={description}
          replacements={replacements}
          headerType={HeaderTypes.sectionHeader}
          headerActionArea={headerActionArea}
          roundedEdges={PageSectionRoundedEdges.top}
          background={PageSectionBackground.transparent}
          noDefaultPadding
          testId={testId}
        >
          {children}
        </PageSection>
      ) : (
        <PageSection
          headerActionArea={headerActionArea}
          roundedEdges={PageSectionRoundedEdges.top}
          background={PageSectionBackground.transparent}
          noDefaultPadding
          testId={testId}
        >
          {children}
        </PageSection>
      )}
    </div>
  );
};
