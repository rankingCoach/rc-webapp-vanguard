import { classNames } from '@helpers/classNames';
import { InfoBox } from '@vanguard/InfoBox/InfoBox';
import styles from './AiContentLabelInfoBox.module.scss';

export interface AiContentLabelInfoBoxProps {
  required: boolean;
  onReadMore: () => void;
  className?: string;
  testId?: string;
}

export const AiContentLabelInfoBox = ({
  required,
  onReadMore,
  className,
  testId = 'ai-content-label-info-box',
}: AiContentLabelInfoBoxProps) => {
  if (!required) return null;

  return (
    <InfoBox
      type="info"
      className={classNames(styles.infoBox, className)}
      testId={testId}
      width="100%"
      links={{ readMore: { text: '', onClick: onReadMore } }}
      description="Created with AI. It may carry an invisible AI marker, and some content may get a visible AI label. Please check all content before you publish. <readMore>Read more</readMore>"
    />
  );
};
