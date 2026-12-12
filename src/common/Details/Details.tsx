import { EditableCard } from '@common/EditableCard/EditableCard';
import { TextIcon } from '@common/TextIcon/TextIcon';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Popover } from '@vanguard/Popover/Popover';
import { FontWeights } from '@vanguard/Text/Text';

import styles from './Details.module.scss';

export interface DetailsProps {
  type?: 'default' | 'businessSummary' | 'generalSettings';
  title: string;
  editLabel: string;
  companyName?: string;
  email?: string;
  website?: { url: string; secure: boolean; securityLabel: string };
  hideWebsiteUrl?: boolean;
  onEdit?: () => void;
}

const mutedInk = 'var(--fn-fg-lightest, var(--dl-fg-muted, GrayText))';

export const Details = ({
  type = 'default', title, editLabel, companyName, email, website, hideWebsiteUrl, onEdit,
}: DetailsProps) => {
  const summary = type === 'businessSummary';
  const iconColor = summary ? 'var(--p500, var(--dl-accent, #006a85))' : mutedInk;

  return (
    <EditableCard
      testId="business-profile-details"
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
        <TextIcon icon={IconNames.business} testId="business-profile-details-icon-biz" plainText iconColor={iconColor}>
          {companyName}
        </TextIcon>
        {!hideWebsiteUrl && !summary && website?.url && (
          <div className={styles.website}>
            <TextIcon icon={IconNames.language} testId="business-profile-details-icon-language" plainText iconColor={mutedInk} ellipsis>
              {website.url}
            </TextIcon>
            <Popover message={<span>{website.securityLabel}</span>}>
              <span data-testid="business-profile-details-website-security">
                <Icon color={mutedInk}>{website.secure ? IconNames.lock : IconNames.lockOpen}</Icon>
              </span>
            </Popover>
          </div>
        )}
        <TextIcon icon={IconNames.mail} testId="business-profile-details-icon-mail" plainText iconColor={iconColor} ellipsis>
          {email}
        </TextIcon>
      </div>
    </EditableCard>
  );
};
