import styles from './ListPageEmpty.module.scss';
import { EmptyStateBlock } from '@common/EmptyStateBlock/EmptyStateBlock';
import { FlatPage } from '@common/FlatPage/FlatPage';
import { ListPageProps } from '@common/ListPage/ListPage';
import { PageSection, PageSectionRoundedEdges } from '@common/PageSection/PageSection';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { Button, ButtonSizes } from '@vanguard/Button/Button';
import { Render } from '@vanguard/Render/Render';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { Inbox, type LucideIcon } from 'lucide-react';
import React from 'react';

export type ListPageEmptyProps<T> = ListPageProps<T> & {
  /** The icon of the empty block (SWP-08); a page with its own `emptySvgIcon` shows that picture instead. */
  icon?: LucideIcon;
};

export const ListPageEmpty = <T,>(props: ListPageEmptyProps<T>) => {
  const {
    emptyTitle,
    emptySubtitle,
    testId,
    title,
    subTitle,
    action,
    emptySvgIcon,
    layout = 'panel',
    icon = Inbox,
  } = props;

  /**
   * Validate props
   */
  if (!emptyTitle && !emptySubtitle) {
    console.error('EngagementListPageEmpty: emptyTitle or emptySubtitle is required');
    return null;
  }

  // The one empty block with its icon disc; a page that brings its own picture keeps it.
  const emptyContent = !emptySvgIcon ? (
    <EmptyStateBlock icon={icon} title={emptyTitle} text={emptySubtitle} testId={'list-page-empty-block'} />
  ) : (
    <div className={styles.container}>
      <img src={emptySvgIcon} alt="loading..." />
      <Render if={typeof emptyTitle === 'string'}>
        <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold} textAlign="center">
          {emptyTitle}
        </Text>
      </Render>
      <Render if={typeof emptyTitle !== 'string'}>{emptyTitle}</Render>
      <Render if={typeof emptySubtitle === 'string'}>
        <Text textAlign="center">{emptySubtitle}</Text>
      </Render>
      <Render if={typeof emptySubtitle !== 'string'}>{emptySubtitle}</Render>
    </div>
  );

  /**
   * Return view
   */
  return (
    <FlatPage
      testId={`${testId ?? 'ListPage'}_Empty`}
      title={title}
      description={subTitle}
      headerActionArea={
        action && (
          <Button
            size={ButtonSizes.extraLarge}
            iconLeft={action?.iconLeft}
            onClick={action?.cta}
            isLoading={action?.loading}
            disabled={action?.disabled}
          >
            {action?.text}
          </Button>
        )
      }
    >
      {/* the empty block is a white card in both layouts: the panel section has no ground of its own */}
      {layout === 'cards' || !emptySvgIcon ? (
        <SurfaceCard padded>{emptyContent}</SurfaceCard>
      ) : (
        <PageSection roundedEdges={PageSectionRoundedEdges.both}>{emptyContent}</PageSection>
      )}
    </FlatPage>
  );
};
