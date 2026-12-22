import { EditableCard } from '@common/EditableCard/EditableCard';
import { TextIcon } from '@common/TextIcon/TextIcon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { FontWeights } from '@vanguard/Text/Text';
import type { ReactNode } from 'react';

import styles from './Address.module.scss';

export interface AddressProps {
  type?: 'default' | 'businessSummary' | 'generalSettings';
  title: string;
  editLabel: string;
  serveModelLabel: string;
  visibilityLabel: string;
  formattedAddress?: string;
  isAddressHidden?: boolean;
  onEdit?: () => void;
  map?: ReactNode;
}

export const Address = ({
  type = 'default', title, editLabel, serveModelLabel, visibilityLabel, formattedAddress, isAddressHidden,
  onEdit, map,
}: AddressProps) => {
  const summary = type === 'businessSummary';
  const iconColor = summary ? 'var(--p500, var(--vgk-role-accent, #006a85))' : 'var(--n400, var(--vgk-role-fg-muted, GrayText))';

  return (
    <EditableCard
      testId="business-profile-address-editable-card"
      title={title}
      translate={false}
      popoverMessage={editLabel}
      editCallback={() => onEdit?.()}
      hideEditButton={!onEdit}
      titleWeight={summary ? FontWeights.bold : FontWeights.medium}
      editButtonVariant="muted"
      headerLayout="spread"
      responsivePadding
      hoverWhenEditable
    >
      <div className={styles.details}>
        <TextIcon
          icon={IconNames.tag}
          iconColor={iconColor}
          verticalAlign="start"
          plainText
          testId="business-profile-address-editable-card-icon-type"
        >
          {serveModelLabel}
        </TextIcon>
        <TextIcon
          icon={isAddressHidden ? IconNames.visibilityOff : IconNames.visibility}
          iconColor={iconColor}
          verticalAlign="start"
          plainText
          testId="business-profile-address-editable-card-icon-visibility"
        >
          {visibilityLabel}
        </TextIcon>
        <TextIcon
          icon={IconNames.location}
          iconColor={iconColor}
          verticalAlign="start"
          plainText
          testId="business-profile-address-editable-card-icon-location"
        >
          {formattedAddress}
        </TextIcon>
        {map && <div data-testid="business-profile-address-editable-card-geocode" className={styles.mapWrapper}>{map}</div>}
      </div>
    </EditableCard>
  );
};
