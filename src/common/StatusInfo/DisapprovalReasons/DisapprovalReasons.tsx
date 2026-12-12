import { pt1 } from '@globalStyles';
import { IconNames } from '@vanguard/Icon/IconNames';
import { CtaWithIcon } from '@vanguard/Table/common/CtaWithIcon/CtaWithIcon';
import { FontWeights, Text } from '@vanguard/Text/Text';
import styles from '../StatusInfo.module.scss';

export interface DisapprovalReasonsProps {
  disapprovalReasons?: readonly string[];
  onReadReason?: (reason: string) => void;
}

export const DisapprovalReasons = ({ disapprovalReasons, onReadReason }: DisapprovalReasonsProps) => (
  <>
    {disapprovalReasons?.map((reason, index) => (
      <div key={index}>
        <Text fontWeight={FontWeights.medium} className={pt1}>
          {reason}
        </Text>
        {onReadReason && (
          <CtaWithIcon onClick={() => onReadReason(reason)} icon={IconNames.caretLeft} position="right">
            <Text
              fontWeight={FontWeights.regular}
              color="var(--brand-color, var(--disapproval-link-ink, inherit))"
              className={styles.disapprovalLink}
            >
              Read more about the issue
            </Text>
          </CtaWithIcon>
        )}
      </div>
    ))}
  </>
);
