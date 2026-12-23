import { classNames } from '@helpers/classNames';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Icon, IconNames } from '@vanguard/Icon';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { type ReactNode, useId } from 'react';
import styles from './AiVisibilityPending.module.scss';

export interface AiVisibilityPendingSection {
  id: string;
  title: string;
  description: string;
}

export type AiVisibilityPendingProps = {
  title: string;
  sections: readonly AiVisibilityPendingSection[];
  activeSectionId: string;
  onSectionChange: (id: string) => void;
  preview: { loading: true } | { loading: false; src?: string };
  loadingIndicatorSrc?: string;
} & (
  | { mode: 'full'; intro: string; children: ReactNode }
  | { mode: 'compact'; seeFullLabel: string; onSeeFull?: () => void }
);

export const AiVisibilityPending = (props: AiVisibilityPendingProps) => {
  const { title, sections, activeSectionId, onSectionChange, preview, loadingIndicatorSrc } = props;

  return (
    <div className={classNames(styles.container, props.mode === 'compact' && styles.containerCompact)}>
      <div className={styles.topSection}>
        {loadingIndicatorSrc && <img src={loadingIndicatorSrc} alt="" />}
        <Text type={TextTypes.heading4} fontWeight={FontWeights.bold} textAlign="center">{title}</Text>
        {props.mode === 'full' && (
          <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold} textAlign="center">{props.intro}</Text>
        )}
      </div>

      <div className={styles.middleSection}>
        <div className={styles.accordionContainer}>
          {sections.map((section) => (
            <PendingSection
              key={section.id}
              section={section}
              expanded={section.id === activeSectionId}
              onSelect={onSectionChange}
            />
          ))}
        </div>
        <div className={styles.previewContainer} data-slot="ai-visibility-pending-preview" aria-busy={preview.loading}>
          {preview.loading === true ? (
            <div className={styles.imagePlaceholder} />
          ) : preview.src && (
            <img src={preview.src} className={styles.carouselImage} alt="" />
          )}
        </div>
      </div>

      {props.mode === 'compact' ? (
        <div className={styles.seeFullButtonContainer}>
          <Button
            type={ButtonTypes.muted}
            size={ButtonSizes.medium}
            rounded
            icon={IconNames.arrowRight}
            iconPosition="right"
            onClick={props.onSeeFull}
          >
            {props.seeFullLabel}
          </Button>
        </div>
      ) : (
        <div className={styles.bottomSection}>{props.children}</div>
      )}
    </div>
  );
};

const PendingSection = ({
  section,
  expanded,
  onSelect,
}: {
  section: AiVisibilityPendingSection;
  expanded: boolean;
  onSelect: (id: string) => void;
}) => {
  const descriptionId = useId();

  return (
    <div className={classNames(styles.accordionItem, expanded && styles.expanded)}>
      <button
        type="button"
        className={styles.accordionHeader}
        aria-expanded={expanded}
        aria-controls={descriptionId}
        onClick={() => onSelect(section.id)}
      >
        <Text fontWeight={expanded ? FontWeights.bold : FontWeights.regular} type={TextTypes.text}>{section.title}</Text>
        <span className={styles.toggleIcon} aria-hidden="true">
          <Icon color="currentColor">{expanded ? IconNames.remove : IconNames.add}</Icon>
        </span>
      </button>
      <div
        id={descriptionId}
        aria-hidden={!expanded}
        className={classNames(styles.accordionContent, expanded && styles.accordionContentExpanded)}
      >
        <Text type={TextTypes.textHelp} color="var(--fn-fg-light, var(--vgk-role-fg-muted, light-dark(#506586, #b9c5d8)))">
          {section.description}
        </Text>
      </div>
    </div>
  );
};
