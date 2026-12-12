import styles from './FinalCTA.module.scss';
import { LandingCta } from '@common/LandingPage/landingPage.types';
import { SectionHeader, SectionHeaderProps } from '@common/LandingPage/SectionHeader/SectionHeader';
import { PageSection, PageSectionBackground, PageSectionRoundedEdges } from '@common/PageSection/PageSection';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Render } from '@vanguard/Render/Render';
import { Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

export interface FinalCTAProps extends SectionHeaderProps {
  cta: LandingCta;
  background?: PageSectionBackground;
  features?: string[];
  children?: React.ReactNode;
}

export const FinalCTA = (props: FinalCTAProps) => {
  const { title, subtitle, cta, background, features, children } = props;

  return (
    <PageSection background={background} roundedEdges={PageSectionRoundedEdges.bottom}>
      <div className={styles.finalCTA}>
        <SectionHeader title={title} titleType={TextTypes.heading2} subtitle={subtitle}>
          <Render if={!!features}>
            <div className={styles.features}>
              {features?.map((item, index) => (
                <div key={index} className={styles.feature}>
                  <Icon fillColor={'var(--s400)'} hasCircle={true} circleSize={20} color={'--fn-fg-on-dark'}>
                    {IconNames.check}
                  </Icon>
                  <Text>{item}</Text>
                </div>
              ))}
            </div>
          </Render>
        </SectionHeader>
        {children}

        <Button
          type={cta.type ?? ButtonTypes.primary}
          size={cta.type === ButtonTypes.muted ? undefined : ButtonSizes.extraLarge}
          onClick={cta.onClick}
          icon={cta.icon ?? IconNames.arrowRight}
          iconPosition={cta.iconPosition ?? 'right'}
          rounded={cta.rounded ?? true}
          isLoading={cta.isLoading}
          disabled={cta.disabled}
        >
          {cta.label}
        </Button>
        {cta.error && (
          <Text type={TextTypes.textHelp} color="var(--e500, var(--landing-cta-error-ink))">
            {cta.error}
          </Text>
        )}
      </div>
    </PageSection>
  );
};
