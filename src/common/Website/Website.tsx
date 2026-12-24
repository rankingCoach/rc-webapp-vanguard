import { EditableCard } from '@common/EditableCard/EditableCard';
import { GeneratedWithAIPill } from '@common/GeneratedWithAIPill/GeneratedWithAIPill';
import { TextIcon } from '@common/TextIcon/TextIcon';
import { hostWritingStyle, translationService } from '@services/translation.service';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Popover } from '@vanguard/Popover/Popover';
import { FontWeights } from '@vanguard/Text/Text';
import { type ReactNode, useState } from 'react';

import styles from './Website.module.scss';

export interface WebsiteProps {
  type?: 'default' | 'businessSummary' | 'generalSettings';
  title: string;
  editLabel: string;
  addLabel: string;
  /** Translation key for showing the website preview. */
  showPreviewLabel: string;
  /** Translation key for hiding the website preview. */
  hidePreviewLabel: string;
  domainName?: string;
  cmsName?: string;
  generatedCmsLabel?: string;
  isMobile?: boolean;
  onEdit?: () => void;
  onAdd?: () => void;
  permissionNotice?: ReactNode;
  securityBadge?: ReactNode;
  securityIcon?: ReactNode;
  /** Supply only while a screenshot is loading or available. Includes the screenshot's security overlay. */
  renderScreenshot?: (layout: 'overlaidDetails' | 'badgeOnly') => ReactNode;
}

export const Website = ({
  type = 'default', title, editLabel, addLabel, showPreviewLabel, hidePreviewLabel, domainName,
  cmsName, generatedCmsLabel, isMobile, onEdit, onAdd, permissionNotice, securityBadge, securityIcon,
  renderScreenshot,
}: WebsiteProps) => {
  const [previewVisible, setPreviewVisible] = useState(true);
  const isSummary = type === 'businessSummary';
  if (!domainName && isSummary) return null;

  const preview = isSummary && previewVisible ? renderScreenshot : undefined;
  const previewLabelKey = previewVisible ? hidePreviewLabel : showPreviewLabel;
  const iconColor = isSummary ? 'var(--p500, var(--vgk-role-accent, #006a85))' : 'var(--fn-fg-lightest, var(--vgk-role-fg-muted, GrayText))';

  return (
    <EditableCard
      testId={domainName ? 'business-website-edit-card' : 'business-website-edit-card-domainless'}
      title={title}
      translate={false}
      popoverMessage={domainName ? editLabel : undefined}
      editCallback={() => onEdit?.()}
      hideEditButton={!domainName || !onEdit}
      titleWeight={isSummary ? FontWeights.bold : FontWeights.medium}
      editButtonVariant="muted"
      headerLayout="spread"
      responsivePadding
      hoverWhenEditable
      actionBtns={isSummary && (
        <>
          {!preview && !isMobile && securityBadge}
          <Popover message={previewLabelKey}>
            <Button
              testId="show-website-preview-button"
              size={ButtonSizes.medium}
              type={ButtonTypes.default}
              icon={previewVisible ? IconNames.visibilityOff : IconNames.visibility}
              ariaLabel={translationService.get(previewLabelKey, undefined, 'one', hostWritingStyle()).value}
              onClick={(event) => {
                event.stopPropagation();
                setPreviewVisible((visible) => !visible);
              }}
            />
          </Popover>
        </>
      )}
    >
      {!domainName ? (
        onAdd ? (
          <Button type={ButtonTypes.muted} size={ButtonSizes.extraLarge} translate={false} onClick={onAdd}>
            {addLabel}
          </Button>
        ) : permissionNotice
      ) : (
        <div className={styles.body}>
          {preview && !isMobile ? preview('overlaidDetails') : (
            <>
              <div>
                <div className={styles.domainRow}>
                  <TextIcon icon={IconNames.language} iconColor={iconColor} verticalAlign="start" ellipsis plainText>
                    {domainName}
                  </TextIcon>
                  {!isSummary && securityIcon}
                </div>
                {isSummary && isMobile && !preview && securityBadge && (
                  <div className={styles.securityBadgeRow}>{securityBadge}</div>
                )}
                {preview?.('badgeOnly')}
              </div>
              <div className={styles.cmsRow}>
                <TextIcon
                  testId="business-website-cms"
                  icon={IconNames.manageProjects}
                  iconColor={iconColor}
                  ellipsis
                  plainText
                >
                  {cmsName}
                </TextIcon>
                {cmsName && generatedCmsLabel && (
                  <GeneratedWithAIPill text={generatedCmsLabel} testId="business-profile-details-generated-with-ai-pill" />
                )}
              </div>
            </>
          )}
        </div>
      )}
    </EditableCard>
  );
};
