import { PageSection, PageSectionBackground } from '@common/PageSection/PageSection';
import { HeaderTypes } from '@vanguard/Header/Header';
import type { TextReplacements } from '@vanguard/Text/Text';
import React from 'react';

export type FlatPageSectionProps = {
  title?: string;
  /** See Header `translateTitle` (default `true`). */
  translateTitle?: boolean;
  description?: string;
  replacements?: TextReplacements;
  headerActionArea?: React.ReactNode;
  children?: React.ReactNode;
  testId?: string;
  className?: string;
  innerRef?: React.ComponentProps<typeof PageSection>['innerRef'];
  isVisible?: boolean;
};

/** Titled group inside a FlatPage: compact header, transparent, unpadded. Cards inside provide the surfaces. */
export const FlatPageSection = (props: FlatPageSectionProps) => {
  const {
    title,
    translateTitle,
    description,
    replacements,
    headerActionArea,
    children,
    testId,
    className,
    innerRef,
    isVisible,
  } = props;

  if (title) {
    return (
      <PageSection
        title={title}
        translateTitle={translateTitle}
        description={description}
        replacements={replacements}
        headerType={HeaderTypes.compactSectionHeader}
        headerActionArea={headerActionArea}
        background={PageSectionBackground.transparent}
        noDefaultPadding
        testId={testId}
        className={className}
        innerRef={innerRef}
        isVisible={isVisible}
      >
        {children}
      </PageSection>
    );
  }

  return (
    <PageSection
      headerActionArea={headerActionArea}
      background={PageSectionBackground.transparent}
      noDefaultPadding
      testId={testId}
      className={className}
      innerRef={innerRef}
      isVisible={isVisible}
    >
      {children}
    </PageSection>
  );
};
