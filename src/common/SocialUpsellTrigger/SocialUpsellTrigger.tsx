import { DashboardCard } from '@common/DashboardCard/DashboardCard';
import { classNames } from '@helpers/classNames';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { IllustrationBlob } from '@vanguard/IllustrationBlob/IllustrationBlob';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import styles from './SocialUpsellTrigger.module.scss';

export interface SocialUpsellTriggerProps {
  title: string;
  description: string;
  ctaText: string;
  eligible: boolean;
  onUpgrade: () => void;
  roundedCta?: boolean;
  illustrationSrc?: string;
}

export const SocialUpsellTrigger = ({
  title, description, ctaText, eligible, onUpgrade, roundedCta = false, illustrationSrc,
}: SocialUpsellTriggerProps) => {
  if (!eligible) return null;

  return (
    <DashboardCard noPadding>
      <div className={classNames(styles.container, styles.card)}>
        <div className={classNames(styles.content, styles.maxWidth)}>
          <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold}>{title}</Text>
          <Text>{description}</Text>
          <div className={styles.cta}>
            <Button size={ButtonSizes.extraLarge} type={ButtonTypes.primary} rounded={roundedCta} onClick={onUpgrade}>
              {ctaText}
            </Button>
          </div>
        </div>
        <span className={styles.orb}>
          {illustrationSrc && (
            <IllustrationBlob
              icon={IconNames.post}
              SVGObject={{ SvgIcon: illustrationSrc, loading: false, error: null }}
              color="var(--eng400)"
            />
          )}
        </span>
      </div>
    </DashboardCard>
  );
};
