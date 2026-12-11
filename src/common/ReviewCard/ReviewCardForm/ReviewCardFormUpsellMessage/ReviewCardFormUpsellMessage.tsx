import styles from './ReviewCardFormUpsellMessage.module.scss';
import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import { Button, ButtonSizes } from '@vanguard/Button';
import { StyledSVG } from '@vanguard/StyledSVG/StyledSVG';
import { Text } from '@vanguard/Text/Text';

export interface ReviewCardFormUpsellMessageProps {
  hasUpgrade: boolean;
  onUpgrade: () => void;
}

export const ReviewCardFormUpsellMessage = ({ hasUpgrade, onUpgrade }: ReviewCardFormUpsellMessageProps) => {
  const { SvgIcon } = useDynamicImport('reputation/blurred_reviews.svg');
  return (
    <div className={styles.container}>
      <StyledSVG src={SvgIcon} className={styles.blurredIcons} />

      <Text textAlign={'center'}>
        {'Your current subscription doesn’t include our<b><i>Reply to reviews</i></b>function.'}
      </Text>
      <Text>Upgrade your subscription to gain access to this feature and many more along with it!</Text>
      <div className={styles.btnContainer}>
        <Button size={ButtonSizes.extraLarge} onClick={() => onUpgrade()} disabled={!hasUpgrade}>
          See upgrade options
        </Button>
      </div>
    </div>
  );
};
