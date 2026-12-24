import { EditableCard } from '@common/EditableCard/EditableCard';
import { TextIcon } from '@common/TextIcon/TextIcon';
import { escapeHtmlText } from '@helpers/escape-html-text';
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

const iconColor = 'var(--fn-fg-lightest, var(--vgk-role-fg-muted, light-dark(#506586, #b9c5d8)))';

export interface PhoneNumbersProps {
  type?: 'default' | 'businessSummary' | 'generalSettings';
  numbers: Partial<Record<PhoneNumberKind, string>>;
  labels: Record<PhoneNumberKind | 'title' | 'edit', string>;
  onEdit?: () => void;
}

export const PhoneNumbers = ({ type = 'default', numbers, labels, onEdit }: PhoneNumbersProps) => {
  const summary = type === 'businessSummary';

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
          return (
            <div className={styles.row} key={kind}>
              <TextIcon icon={icon} iconColor={iconColor} testId={testId} plainText>
                {number}
              </TextIcon>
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
