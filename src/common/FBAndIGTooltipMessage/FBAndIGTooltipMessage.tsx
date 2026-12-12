import { classNames } from '@helpers/classNames';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import styles from './FBAndIGTooltipMessage.module.scss';

export interface FBAndIGTooltipMessageProps {
  title: string;
  paragraphs: readonly string[];
  /** The surface the host uses to present the message. */
  surface: 'popover' | 'sheet';
}

export const FBAndIGTooltipMessage = ({ title, paragraphs, surface }: FBAndIGTooltipMessageProps) => (
  <div className={classNames(styles.message, styles[surface])}>
    <Text type={TextTypes.textHelp} fontWeight={FontWeights.bold} color="inherit" textAlign="start">{title}</Text>
    {paragraphs.map((paragraph) => (
      <Text key={paragraph} type={TextTypes.textHelp} color="inherit" textAlign="start">{paragraph}</Text>
    ))}
  </div>
);
