import { EditableCard } from '@common/EditableCard/EditableCard';
import { TextIcon } from '@common/TextIcon/TextIcon';
import { escapeHtmlText } from '@helpers/escape-html-text';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { IconNames } from '@vanguard/Icon/IconNames';
import { TagList } from '@vanguard/TagList/TagList';
import { FontWeights, TextTypes } from '@vanguard/Text/Text';

import styles from './ServiceAreas.module.scss';

export interface ServiceAreasProps {
  type?: 'default' | 'businessSummary' | 'generalSettings';
  title: string;
  editLabel: string;
  subtitle: string;
  designLanguageSubtitle: string;
  areas: readonly { id?: number | string; name?: string }[];
  onEdit?: () => void;
  testId?: string;
}

export const ServiceAreas = ({
  type = 'default', title, editLabel, subtitle, designLanguageSubtitle, areas, onEdit, testId,
}: ServiceAreasProps) => {
  const designLanguage = useHasDesignLanguageAttribute();
  const summary = type === 'businessSummary';
  const iconColor = designLanguage
    ? 'var(--fn-fg-lightest, var(--vgk-role-fg-muted))'
    : summary ? 'var(--p500, var(--vgk-role-accent, #006a85))' : 'var(--n400, var(--vgk-role-fg-muted, GrayText))';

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
          iconColor={iconColor}
          textType={designLanguage ? undefined : TextTypes.textHelp}
          fontWeight={designLanguage ? undefined : FontWeights.medium}
          plainText
        >
          {designLanguage ? designLanguageSubtitle : subtitle}
        </TextIcon>
        <TagList
          className={styles.areas}
          tags={areas.map(({ id, name }, index) => ({ id: id ?? `area-${index}`, text: name && escapeHtmlText(name) }))}
        />
      </div>
    </EditableCard>
  );
};
