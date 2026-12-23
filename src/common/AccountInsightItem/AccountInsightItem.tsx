import styles from "./AccountInsightItem.module.scss";
import { TEXT_INK, TEXT_INK_LIGHT } from '@helpers/text-ink';
import { InfoIcon } from "@common/InfoIcon/InfoIcon";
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
  /** One of the six figures of the Google Ads statistics: a light caption label, the value as a bold heading 4. */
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
      className={classNames(styles.figure, isSummaryFigure && styles.summaryFigure)}
    >
      <div className={styles.label}>
        <Text
          fontWeight={isSummaryFigure ? FontWeights.regular : titleFontWeight}
          type={isSummaryFigure ? TextTypes.textCaption : titleType}
          color={isSummaryFigure ? TEXT_INK_LIGHT : undefined}
        >
          {text}
        </Text>
        <AnimatedConditional condition={!isReport}>
          <InfoIcon title={text} size={IconSize.small} message={infoText} />
        </AnimatedConditional>
      </div>
      {isLoading ? (
        <SmallLoader />
      ) : (
        <Text
          translate={false}
          type={isSummaryFigure ? TextTypes.heading4 : TextTypes.heading3}
          fontWeight={FontWeights.bold}
          color={isSummaryFigure ? TEXT_INK : undefined}
          className={styles.value}
        >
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
