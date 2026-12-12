import { useLazyImage } from '@custom-hooks/useLazyImage';
import { classNames } from '@helpers/classNames';
import { dataFlag } from '@helpers/data-attributes';
import { secondsToTimeDuration } from '@helpers/data-formatters';
import { updateImageUrlWithBaseRequest } from '@helpers/update-image-url-with-base-request';
import { translationService } from '@services/translation.service';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { GalleryPlaceholderFormat } from '@vanguard/Gallery/Gallery/PhotoPlaceholder/PhotoPlaceholder';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Render } from '@vanguard/Render/Render';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import { keyboardButton } from '../../../../primitives/react/ButtonBase/keyboard-button';

import { MediaItemFile } from '../Gallery';
import { GalleryMediaItemType } from '../gallery-media-item-type';
import styles from './GalleryMediaItem.module.scss';

export type GalleryMediaItemAction = {
  callback: (mediaItemFile: MediaItemFile) => void;
  text: string;
  icon: IconNames | React.ReactNode;
  disabled?: boolean;
};

interface Props {
  mediaItem: MediaItemFile;
  actions?: GalleryMediaItemAction[];
  selectable?: boolean;
  isSelected?: boolean;
  onSelect?: (selected: boolean) => void;
  format?: GalleryPlaceholderFormat;
  width?: number;
  height?: number;
}

const ownedIconClicks = new WeakSet<React.MouseEvent<Element>>();

/** Record when a supplied icon handler actually runs without stopping the click from bubbling. */
const trackIconClicks = (icon: React.ReactNode): React.ReactNode => {
  if (Array.isArray(icon)) return icon.map(trackIconClicks);
  if (!React.isValidElement<React.DOMAttributes<Element>>(icon)) return icon;

  const { children, onClick } = icon.props;
  const trackedChildren = trackIconClicks(children);
  if (!onClick && trackedChildren === children) return icon;

  return React.cloneElement(icon, {
    children: trackedChildren,
    onClick: onClick && ((...args) => {
      const [event] = args;
      if (event?.nativeEvent) ownedIconClicks.add(event);
      onClick(...args);
    }),
  });
};

export const GalleryMediaItem = (props: Props) => {
  const { mediaItem, actions = [], format = 'square', onSelect } = props;
  let { width, height, selectable, isSelected } = props;

  const mediaItemSrc =
    mediaItem.publicThumbnailUrl ?? mediaItem.publicUrl ?? mediaItem.mediaItemContent?.base64EncodedContent ?? '';
  const toBeDeleted = mediaItem?.settings?.toBeDeleted ?? false;
  const { isLazyLoading } = useLazyImage(mediaItemSrc);

  // If there are any actions provided, then we can not have a selection action on the image
  if (actions.length) {
    selectable = false;
    isSelected = false;
  }

  if (!width) {
    width = format === 'square' ? 152 : 274;
  }

  if (!height) {
    height = format === 'square' ? 152 : 154;
  }

  /**
   * CASE: loading
   */
  if (isLazyLoading) {
    return (
      <ComponentContainer data-slot="gallery-media-item-container" className={styles.mediaItemContainer} style={{ width, height }}>
        <Skeleton type={SkeletonTypes.rectangle} height={height} width={width} />
      </ComponentContainer>
    );
  }

  /**
   * Return view
   */
  const canSelect = Boolean(selectable && onSelect);
  const selectionLabel = canSelect
    ? mediaItem.mediaItemLabel || mediaItem.mediaItemName || translationService.get('Select media').value
    : undefined;
  return (
    <div
      data-slot="gallery-media-item-container"
      className={styles.mediaItemContainer}
      style={{ width, height }}
      role={canSelect ? 'button' : undefined}
      tabIndex={canSelect ? 0 : undefined}
      aria-pressed={canSelect ? Boolean(isSelected) : undefined}
      aria-label={selectionLabel}
      {...(canSelect ? keyboardButton : undefined)}
      onClick={() => {
        selectable && onSelect && onSelect(!isSelected);
      }}
    >
      <div
        data-slot="gallery-media-item"
        className={classNames(styles.mediaItem, toBeDeleted ? styles.toBeDeleted : '')}
        style={{ backgroundImage: `url(${updateImageUrlWithBaseRequest(mediaItemSrc)})`, width, height }}
      >
        <Render if={selectable || !!actions.length}>
          <div
            data-slot="gallery-media-item-options"
            data-selected={dataFlag(isSelected)}
            className={classNames(
              styles.overlayOptions,
              isSelected ? styles.isSelected : undefined,
              selectable ? styles.selectable : undefined,
            )}
          >
            {actions.map((action, index) => (
              <div key={index} className={styles.actionContainer}>
                <div
                  data-slot="gallery-media-item-action"
                  data-disabled={dataFlag(action.disabled)}
                  onClick={(event) => {
                    if (!action.disabled && !ownedIconClicks.has(event)) action.callback?.(mediaItem);
                  }}
                  className={classNames(styles.overlayOptionText, action.disabled ? styles.disabled : '')}
                >
                  {typeof action.icon === 'object' ? (
                    trackIconClicks(action.icon)
                  ) : (
                    <Icon type={IconSize.small} color={'--n100'}>
                      {action.icon as IconNames}
                    </Icon>
                  )}
                  <Text
                    data-gallery-action-label=""
                    role="button"
                    tabIndex={action.disabled ? -1 : 0}
                    aria-disabled={action.disabled || undefined}
                    {...(!action.disabled ? keyboardButton : undefined)}
                    fontWeight={FontWeights.bold}
                    color={'var(--n100, var(--gallery-tile-inverse-ink))'}
                  >
                    {action.text}
                  </Text>
                </div>
                {/*{index < actions.length - 1 && <div className={classNames(styles.overlayOption, styles.actionDivider)} />}*/}
              </div>
            ))}
            <Render if={isSelected}>
              <Icon type={IconSize.large} color={'--fn-bg-cta-fg'}>
                {IconNames.check}
              </Icon>
            </Render>
          </div>
        </Render>

        <Render if={mediaItem.fileType?.includes('video') || mediaItem.type === GalleryMediaItemType.video}>
          <div data-slot="gallery-media-item-video-metadata" className={classNames(styles.videoMetadataContainer)}>
            <Text type={TextTypes.textCaption} color={'var(--fn-bg, var(--gallery-tile-inverse-ink))'} className={classNames(styles.videoDuration)}>
              {mediaItem.settings?.videoDuration ?? secondsToTimeDuration(mediaItem.metadata?.videoMetadata?.duration)}
            </Text>
          </div>
        </Render>
      </div>
    </div>
  );
};
