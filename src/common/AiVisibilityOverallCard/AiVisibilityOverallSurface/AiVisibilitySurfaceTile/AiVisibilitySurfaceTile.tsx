import styles from './AiVisibilitySurfaceTile.module.scss';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Text, FontWeights, TextTypes } from '@vanguard/Text/Text';

export interface AiVisibilitySurfaceTileProps {
  /** Translation key of the label. */
  label: string;
  icon: IconNames;
  value: number;
  testId?: string;
}

/** A count on ADO's surface: a glass tile in the surface's quiet fill (GST-24A note 5). */
export const AiVisibilitySurfaceTile = (props: AiVisibilitySurfaceTileProps) => {
  const { label, icon, value, testId } = props;

  return (
    <div className={styles.tile} data-testid={testId}>
      <Text type={TextTypes.textCaption} color="inherit" className={styles.label}>
        {label}
      </Text>
      <span className={styles.value}>
        <Icon color="currentColor">{icon}</Icon>
        <Text
          type={TextTypes.textIntro}
          fontWeight={FontWeights.bold}
          color="inherit"
          translate={false}
          className={styles.number}
        >
          {value}
        </Text>
      </span>
    </div>
  );
};
