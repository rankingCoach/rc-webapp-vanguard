import { EditableCard } from '@common/EditableCard/EditableCard';
import { SectionMissing } from '@common/SectionMissing/SectionMissing';
import { escapeHtmlText } from '@helpers/escape-html-text';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { TagType } from '@vanguard/TagList/Tag/TagType.enum';
import { TagList } from '@vanguard/TagList/TagList';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { Tag } from 'lucide-react';

import styles from './Categories.module.scss';

export interface BusinessCategory {
  id?: number | string;
  text?: string;
}

export interface CategoriesProps {
  type?: 'default' | 'businessSummary' | 'generalSettings';
  categories?: readonly BusinessCategory[];
  labels: {
    title: string;
    edit: string;
    primary: string;
    missingTitle: string;
    missingDescription: string[];
    missingAction: string;
  };
  generated?: { text: string; tooltipMessage?: string };
  onEdit?: () => void;
}

export const Categories = ({ type = 'default', categories = [], labels, generated, onEdit }: CategoriesProps) => {
  const designLanguage = useHasDesignLanguageAttribute();
  const [primary, ...secondary] = categories;
  const edit = () => onEdit?.();

  if (!primary) {
    return (
      <SectionMissing
        testId="categories-missing"
        icon={Tag}
        title={labels.missingTitle}
        description={labels.missingDescription}
        buttonText={labels.missingAction}
        buttonCallback={edit}
        readOnly={!onEdit}
      />
    );
  }

  return (
    <EditableCard
      testId="categories"
      title={labels.title}
      translate={false}
      editCallback={edit}
      popoverMessage={labels.edit}
      hideEditButton={!onEdit}
      titleWeight={type === 'businessSummary' ? FontWeights.bold : FontWeights.medium}
      titleAiInfo={generated && { show: true, ...generated }}
      editButtonVariant="muted"
      headerLayout="spread"
      responsivePadding
      hoverWhenEditable
    >
      <div className={styles.primary}>
        <TagList className="primary-container" tags={[{ ...primary, type: TagType.primary }]} />
        <Text
          className={styles.primaryLabel}
          type={designLanguage ? TextTypes.textHelp : undefined}
          translate={false}
          testId="categories-primary-label"
        >
          {escapeHtmlText(labels.primary)}
        </Text>
      </div>
      {secondary.length > 0 && (
        <TagList
          className={styles.secondary}
          tags={secondary.map(({ id, text }, index) => ({ id: id ?? `category-${index}`, text, type: TagType.default }))}
        />
      )}
    </EditableCard>
  );
};
