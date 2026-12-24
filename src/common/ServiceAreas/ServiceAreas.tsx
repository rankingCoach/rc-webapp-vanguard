import { EditableCard } from '@common/EditableCard/EditableCard';
import { TextIcon } from '@common/TextIcon/TextIcon';
import { escapeHtmlText } from '@helpers/escape-html-text';
import { IconNames } from '@vanguard/Icon/IconNames';
import { TagList } from '@vanguard/TagList/TagList';
import { FontWeights } from '@vanguard/Text/Text';

import styles from './ServiceAreas.module.scss';

export interface ServiceAreasProps {
  type?: 'default' | 'businessSummary' | 'generalSettings';
  title: string;
  editLabel: string;
  /** @deprecated No effect: every look shows `designLanguageSubtitle`. */
  subtitle?: string;
  /** The line above the areas, in every look. */
  designLanguageSubtitle: string;
  areas: readonly { id?: number | string; name?: string }[];
  onEdit?: () => void;
  testId?: string;
}

export const ServiceAreas = ({
  type = 'default', title, editLabel, designLanguageSubtitle, areas, onEdit, testId,
}: ServiceAreasProps) => {
  const summary = type === 'businessSummary';

  return (
    <EditableCard
      testId={testId}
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
      <div className={styles.content}>
        <TextIcon
          testId={testId ? `${testId}-subtitle` : undefined}
          icon={IconNames.queriesTarget}
          iconColor={'var(--fn-fg-lightest, var(--vgk-role-fg-muted, light-dark(#506586, #b9c5d8)))'}
          plainText
        >
          {designLanguageSubtitle}
        </TextIcon>
        <TagList
          className={styles.areas}
          tags={areas.map(({ id, name }, index) => ({ id: id ?? `area-${index}`, text: name && escapeHtmlText(name) }))}
        />
      </div>
    </EditableCard>
  );
};
