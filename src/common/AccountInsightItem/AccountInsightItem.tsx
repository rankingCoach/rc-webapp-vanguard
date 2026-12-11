import styles from "./AccountInsightItem.module.scss";
import { InfoIcon } from "@common/InfoIcon/InfoIcon";
import { dFlex, dFlexColumn, gap0_5 } from "@globalStyles";
import { classNames } from "@helpers/classNames";
import { AnimatedConditional } from '@vanguard/AnimatedConditional/AnimatedConditional';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { IconSize } from '@vanguard/Icon/Icon';
import { SmallLoader } from '@vanguard/SmallLoader/SmallLoader';
import { FontWeights, Text, type TextReplacements, TextTypes } from '@vanguard/Text/Text';

export interface AccountInsightItemProps {
  text: string;
  infoText: string;
  value: string;
  footerNote?: string;
  replacements?: TextReplacements;
  isLoading?: boolean;
  titleFontWeight?: FontWeights;
  titleType?: TextTypes;
  isReport?: boolean;
  /** One of the six figures of the Google Ads statistics: under the design language label 13 px, value 24 / 30 / 700. */
  isSummaryFigure?: boolean;
  testId?: string;
}

export const AccountInsightItem = (props: AccountInsightItemProps) => {
  const {
    text,
    infoText,
    value,
    footerNote,
    replacements,
    isLoading,
    titleFontWeight,
    titleType,
    isReport,
    isSummaryFigure = false,
    testId,
  } = props;
  return (
    <ComponentContainer
      testId={testId}
      className={classNames(dFlexColumn, gap0_5, isSummaryFigure && styles.summaryFigure)}
    >
      <div className={classNames(dFlex, gap0_5, styles.label)}>
        <Text fontWeight={titleFontWeight} type={titleType}>
          {text}
        </Text>
        <AnimatedConditional condition={!isReport}>
          <InfoIcon title={text} size={IconSize.small} message={infoText} />
        </AnimatedConditional>
      </div>
      {isLoading ? (
        <SmallLoader />
      ) : (
        <Text translate={false} type={TextTypes.heading3} fontWeight={FontWeights.bold} className={styles.value}>
          {value}
        </Text>
      )}
      <AnimatedConditional condition={!!footerNote && !isReport}>
        <Text replacements={replacements} type={TextTypes.textCaption}>
          {footerNote}
        </Text>
      </AnimatedConditional>
    </ComponentContainer>
  );
};
