import { TextIcon } from '@common/TextIcon/TextIcon';
import { breakpoints } from '@config/breakpoints';
import { useWindowResize } from '@custom-hooks/use-window.resize';
import { classNames } from '@helpers/classNames';
import { escapeHtmlText } from '@helpers/escape-html-text';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { ActionCard, type ActionCardProps } from '@vanguard/ActionCard/ActionCard';
import { ActionCardBody } from '@vanguard/ActionCard/ActionCardBody/ActionCardBody';
import { ActionCardHeader } from '@vanguard/ActionCard/ActionCardHeader/ActionCardHeader';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { ImgWithLoader } from '@vanguard/ImgWithLoader/ImgWithLoader';
import { InfoBox } from '@vanguard/InfoBox/InfoBox';
import { StatusBadge } from '@vanguard/StatusBadge/StatusBadge';
import { FontWeights, Text, type TextProps, type TextReplacements, TextTypes } from '@vanguard/Text/Text';
import { Clock } from 'lucide-react';
import type { ComponentProps, MouseEventHandler, ReactNode } from 'react';
import { animated, config, useSpring } from 'react-spring';

import styles from './EngagementCard.module.scss';

export interface EngagementCardItem {
  kind: 'post' | 'event' | 'other';
  typeLabel: string;
  status: string;
  statusLabel: string;
  scheduledStatusLabel?: string;
  createdLabel?: string;
  instagramStoryLabel?: string;
  content: string;
  event?: { title: string; dateLine: string; designLanguageDateLine: string };
  image?: { src: string; alt: string; kind: 'photo' | 'video'; additionalText?: string };
}

export interface EngagementCardFailure {
  id: string;
  title?: string;
  description: string | string[];
  replacements?: TextReplacements;
}

export interface EngagementCardProps {
  item?: EngagementCardItem;
  /** Rendered as a classic scheduled line or as a draft proposal. */
  scheduleNotice?: ReactNode;
  failureNotices?: readonly EngagementCardFailure[];
  actions?: ActionCardProps['actions'];
  listings?: ReactNode;
  insights?: ReactNode;
  comments?: ReactNode;
  innerRef?: ComponentProps<typeof ComponentContainer>['innerRef'];
  loading?: boolean;
  simple?: boolean;
  forceMobile?: boolean;
  isEmailRender?: boolean;
  insideSurfaceCard?: boolean;
  isSelectable?: boolean;
  selected?: boolean;
  onSelectionChange?: MouseEventHandler<HTMLDivElement>;
  contentWordBreak?: TextProps['wordBreak'];
  maxContentLength?: number;
  shortDescription?: boolean;
}

const STATUS_TONE = new Map([
  ['published', styles.statusTagOk],
  ['scheduled', styles.statusTagInfo],
  ['publishing', styles.statusTagInfo],
  ['publishing_queued', styles.statusTagInfo],
  ['not_approved', styles.statusTagWarn],
  ['no_directories_selected_for_publishing', styles.statusTagWarn],
  ['error', styles.statusTagErr],
]);

const selectionColor = 'var(--p300, var(--dl-accent, #006a85))';
const selectionInk = 'var(--fn-fg-on-dark, var(--dl-background, white))';

export const EngagementCard = ({
  item,
  scheduleNotice,
  failureNotices,
  actions,
  listings,
  insights,
  comments,
  innerRef,
  loading = false,
  simple = false,
  forceMobile = false,
  isEmailRender = false,
  insideSurfaceCard = false,
  isSelectable = false,
  selected = false,
  onSelectionChange,
  contentWordBreak,
  maxContentLength,
  shortDescription,
}: EngagementCardProps) => {
  const designLanguage = useHasDesignLanguageAttribute();
  const wide = useWindowResize(100) > breakpoints.mobile;
  const selectable = !isEmailRender && isSelectable;
  const overlayAnimation = useSpring({
    from: { width: 0 },
    to: { width: selected ? 56 : 0 },
    config: { ...config.molasses, duration: 320, friction: 100 },
    immediate: !selectable,
  });
  const iconAnimation = useSpring({
    opacity: selected ? 1 : 0,
    config: { ...config.molasses, delay: 900 },
    immediate: !selectable,
  });

  if (!item) return null;

  const { status, typeLabel, statusLabel, scheduledStatusLabel, createdLabel, instagramStoryLabel, event, image, kind, content } = item;
  const cardActions = isEmailRender || simple || isSelectable ? undefined : actions;
  const scheduledLabel = designLanguage && status === 'scheduled' ? scheduledStatusLabel : undefined;
  const lineClamp = !forceMobile || kind === 'other' ? 6 : kind === 'event' ? (image ? 3 : 10) : (image ? 5 : 12);

  return (
    <ComponentContainer
      role="article"
      innerRef={innerRef}
      className={classNames(
        styles.container,
        forceMobile && styles.forceMobile,
        selected && styles.selected,
        selectable && styles.selectable,
        insideSurfaceCard && styles.insideSurfaceCard,
      )}
      onClick={isEmailRender ? undefined : onSelectionChange}
    >
      {selectable && (
        <animated.div className={styles.selectedIconOverlay} style={wide ? overlayAnimation : undefined}>
          <animated.div style={iconAnimation}>
            {selected && (
              <Icon
                hasCircle
                color={wide ? selectionColor : selectionInk}
                fillColor={wide ? selectionInk : selectionColor}
                className={styles.selectedIcon}
                forceSize={32}
              >
                {IconNames.check}
              </Icon>
            )}
          </animated.div>
        </animated.div>
      )}
      <ActionCard actions={cardActions} cardBodyStyle={forceMobile ? { padding: 12 } : undefined}>
        <ActionCardHeader disabled={loading} actions={cardActions}>
          <div className={styles.header}>
            <div className={styles.headerLeft}>
              {!simple && (
                <TextIcon textTight iconSize={IconSize.small} fontWeight={FontWeights.bold} icon={IconNames.calendar} translate={false}>
                  {typeLabel}
                </TextIcon>
              )}
              {listings}
              {!simple && (
                <>
                  <span className={styles.statusTagSlot} data-testid="engagement-card-status">
                    <StatusBadge
                      status={status}
                      text={scheduledLabel || statusLabel}
                      translate={false}
                      capitalizeStatus={false}
                      hideIcon={status !== 'publishing' && status !== 'publishing_queued'}
                      className={classNames(styles.statusTag, STATUS_TONE.get(status) ?? styles.statusTagNeutral)}
                    />
                  </span>
                  {instagramStoryLabel && (
                    <StatusBadge
                      status="published_variant"
                      text={instagramStoryLabel}
                      translate={false}
                      capitalizeStatus={false}
                      hideIcon
                      className={classNames(styles.publishedStories, styles.statusTag, styles.statusTagNeutral)}
                    />
                  )}
                </>
              )}
            </div>
            <div>
              {createdLabel && (
                <Text className={styles.muted} textTight textWrap="no-wrap" type={TextTypes.textCaption} translate={false}>
                  {createdLabel}
                </Text>
              )}
            </div>
          </div>
        </ActionCardHeader>
        {scheduleNotice && !scheduledLabel && (
          <div className={styles.schedule}>
            <Icon color="var(--p500, var(--dl-accent, #006a85))" fillColor="var(--p100, var(--dl-accent-soft, transparent))" hasCircle>
              {IconNames.clock}
            </Icon>
            {scheduleNotice}
          </div>
        )}
        {status === 'error' && failureNotices?.map(({ id, title, description, replacements }) =>
          isEmailRender ? (
            <div key={id} role="note" className={styles.emailNotice} data-testid="engagement-card-error">
              {title && <Text fontWeight={FontWeights.bold} replacements={replacements}>{title}</Text>}
              {(typeof description === 'string' ? [description] : description).map((line, index) => (
                <Text key={index} replacements={replacements}>{line}</Text>
              ))}
            </div>
          ) : (
            <InfoBox key={id} type="danger" position="start" title={title} description={description} replacements={replacements}
              testId="engagement-card-error" />
          ),
        )}
        <ActionCardBody>
          <div className={styles.body}>
            {image && (
              <div className={styles.bodyInnerImage}>
                <ImgWithLoader shouldShow alt={image.alt} src={image.src} className={styles.bodyInnerImage}
                  showMediaType mediaType={image.kind} additionalText={image.additionalText} />
              </div>
            )}
            <div className={styles.rightBodySection}>
              {event?.title && (
                <>
                  <div className={styles.title}>
                    <Text className={styles.title} translate={false} testId="engagement-card-event-title"
                      type={forceMobile ? TextTypes.text : TextTypes.textIntro}
                      fontWeight={FontWeights.bold} textTight allowNewLines>
                      {escapeHtmlText(event.title)}
                    </Text>
                  </div>
                  <div className={styles.dates} data-testid="engagement-card-event-date">
                    {designLanguage && <Clock size={14} strokeWidth={2} aria-hidden className={styles.datesIcon} />}
                    <Text className={styles.muted} type={designLanguage || forceMobile ? TextTypes.textHelp : TextTypes.text} translate={false}>
                      {designLanguage ? event.designLanguageDateLine : event.dateLine}
                    </Text>
                  </div>
                </>
              )}
              <div className={classNames(styles.description, shortDescription && styles.shortDescription)}
                style={shortDescription ? { WebkitLineClamp: lineClamp } : undefined}>
                <Text wordBreak={contentWordBreak} testId="engagement-card-content" maxChar={maxContentLength}
                  allowNewLines fontSize={14} type={TextTypes.textHelp} textAlign="left" translate={false}>
                  {escapeHtmlText(content)}
                </Text>
              </div>
            </div>
          </div>
          {insights}
          {comments}
        </ActionCardBody>
      </ActionCard>
    </ComponentContainer>
  );
};
