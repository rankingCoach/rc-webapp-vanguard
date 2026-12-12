import { useWindowResize } from '@custom-hooks/use-window.resize';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { IconNames } from '@vanguard/Icon/IconNames';
import { StyledSVG } from '@vanguard/StyledSVG/StyledSVG';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import styles from './AiVisibilityUpsellTriggerSmall.module.scss';

export interface AiVisibilityUpsellTriggerSmallProps {
  hasUpgrades: boolean;
  onUpgrade: () => void;
  modelsImageSrc?: string;
  shadowStarSrc?: string;
}

export const AiVisibilityUpsellTriggerSmall = ({
  hasUpgrades,
  onUpgrade,
  modelsImageSrc,
  shadowStarSrc,
}: AiVisibilityUpsellTriggerSmallProps) => {
  const isMobile = useWindowResize() <= 767;

  if (!hasUpgrades) return null;

  return (
    <ComponentContainer className={styles.upsellTriggerSmall}>
      <div className={styles.backgroundAssets} aria-hidden="true">
        <div className={styles.shadowStar}>{shadowStarSrc && <StyledSVG src={shadowStarSrc} />}</div>
      </div>
      <div className={styles.aiModels} aria-hidden="true">
        {modelsImageSrc && <StyledSVG src={modelsImageSrc} />}
      </div>
      <Text
        type={TextTypes.text}
        fontWeight={FontWeights.medium}
        color="var(--fn-fg-on-dark, var(--ai-upsell-message-ink))"
        textAlign="center"
        className={styles.upsellMessage}
      >
        Get more searches, recurring analysis and history tracking
      </Text>
      <Button
        type={ButtonTypes.primary}
        inverted
        rounded
        size={isMobile ? ButtonSizes.extraLarge : ButtonSizes.medium}
        icon={IconNames.arrowRight}
        iconPosition="right"
        onClick={onUpgrade}
      >
        Upgrade now
      </Button>
    </ComponentContainer>
  );
};
