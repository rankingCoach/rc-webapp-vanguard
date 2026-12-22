import { EditableCard } from '@common/EditableCard/EditableCard';
import { TextIcon } from '@common/TextIcon/TextIcon';
import { escapeHtmlText } from '@helpers/escape-html-text';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { IconNames } from '@vanguard/Icon/IconNames';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';

import styles from './PhoneNumbers.module.scss';

const phoneKinds = [
  { kind: 'primary', icon: IconNames.callTracking, testSuffix: 'phone' },
  { kind: 'additional', icon: IconNames.phone, testSuffix: 'phone-secondary' },
  { kind: 'mobile', icon: IconNames.mobile, testSuffix: 'mobile' },
  { kind: 'fax', icon: IconNames.fax, testSuffix: 'text' },
  { kind: 'whatsapp', icon: IconNames.whatsapp, testSuffix: 'whatsapp' },
  { kind: 'sms', icon: IconNames.text, testSuffix: 'sms' },
] as const;

export type PhoneNumberKind = (typeof phoneKinds)[number]['kind'];

export interface PhoneNumbersProps {
  type?: 'default' | 'businessSummary' | 'generalSettings';
  numbers: Partial<Record<PhoneNumberKind, string>>;
  labels: Record<PhoneNumberKind | 'title' | 'edit', string>;
  onEdit?: () => void;
}

export const PhoneNumbers = ({ type = 'default', numbers, labels, onEdit }: PhoneNumbersProps) => {
  const designLanguage = useHasDesignLanguageAttribute();
  const summary = type === 'businessSummary';
  const iconColor = designLanguage
    ? 'var(--fn-fg-lightest, var(--vgk-role-fg-muted))'
    : summary ? 'var(--p500, var(--vgk-role-accent, #006a85))' : 'var(--n400, var(--vgk-role-fg-muted, GrayText))';

  return (
    <EditableCard
      testId="business-profile-phone-numbers"
      title={labels.title}
      translate={false}
      popoverMessage={labels.edit}
      editCallback={() => onEdit?.()}
      hideEditButton={!onEdit}
      titleWeight={summary ? FontWeights.bold : FontWeights.medium}
      editButtonVariant="muted"
      headerLayout="spread"
      responsivePadding
      hoverWhenEditable
    >
      <div className={styles.details}>
        {phoneKinds.map(({ kind, icon, testSuffix }) => {
          const number = numbers[kind];
          if (kind !== 'primary' && !number) return null;
          const testId = `business-profile-phone-numbers-icon-${testSuffix}`;
          const label = <TextIcon key={kind} icon={icon} iconColor={iconColor} testId={testId} plainText>{number}</TextIcon>;
          if (!designLanguage) return label;
          return (
            <div className={styles.row} key={kind}>
              {label}
              <Text type={TextTypes.textCaption} translate={false} className={styles.caption} testId={`${testId}-kind`}>
                {escapeHtmlText(labels[kind])}
              </Text>
            </div>
          );
        })}
      </div>
    </EditableCard>
  );
};
