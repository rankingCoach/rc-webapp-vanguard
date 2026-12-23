import cardStyles from '../ListPageCard.module.scss';
import styles from './ListPageEmpty.module.scss';
import { EmptyStateBlock } from '@common/EmptyStateBlock/EmptyStateBlock';
import { FlatPage } from '@common/FlatPage/FlatPage';
import { ListPageProps } from '@common/ListPage/ListPage';
import { PageSection, PageSectionRoundedEdges } from '@common/PageSection/PageSection';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import { classNames } from '@helpers/classNames';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { Button, ButtonSizes } from '@vanguard/Button/Button';
import { Render } from '@vanguard/Render/Render';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { Inbox, type LucideIcon } from 'lucide-react';
import React from 'react';

export type ListPageEmptyProps<T> = ListPageProps<T> & {
  /** The glyph of the design language's empty block (SWP-08); the UFO picture stays with the switch off. */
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
  const { SvgIcon } = useDynamicImport(`placeholders/ufo.svg`);
  const hasDesignLanguage = useHasDesignLanguageAttribute();

  /**
   * Validate props
   */
  if (!emptyTitle && !emptySubtitle) {
    console.error('EngagementListPageEmpty: emptyTitle or emptySubtitle is required');
    return null;
  }

  // The image, title and subtitle: in the page card (panel layout) or in their own card (cards layout). Under the
  // design language the one empty block with its icon disc replaces the UFO picture and its offset (SWP-08 note 3); a
  // page that brings its own picture keeps it.
  const showsEmptyBlock = hasDesignLanguage && !emptySvgIcon;
  const emptyContent = showsEmptyBlock ? (
    <EmptyStateBlock icon={icon} title={emptyTitle} text={emptySubtitle} testId={'list-page-empty-block'} />
  ) : (
    <div className={styles.container}>
      <img
        className={emptySvgIcon ? undefined : classNames(styles.img, layout === 'cards' && styles.imgInCard)}
        src={emptySvgIcon ? emptySvgIcon : SvgIcon}
        alt="loading..."
      />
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
      {/* the empty block is a white card in both layouts: under the design language the panel section is the cloud */}
      {layout === 'cards' || showsEmptyBlock ? (
        <SurfaceCard padded className={cardStyles.card}>
          {emptyContent}
        </SurfaceCard>
      ) : (
        <PageSection roundedEdges={PageSectionRoundedEdges.both}>{emptyContent}</PageSection>
      )}
    </FlatPage>
  );
};
