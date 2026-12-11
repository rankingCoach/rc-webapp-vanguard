import { FontWeights, Text } from '@vanguard/Text/Text';
import React from 'react';
import { animated, useSpring } from 'react-spring';
import { classNames } from '@helpers/classNames';
import styles from './StackedImagesPreview.module.scss';

export interface StackedImagesPreviewProps {
  images: string[];
  isHovered?: boolean;
  badgeTitle?: string;
  badgeSubtitle?: string;
}

export const StackedImagesPreview = (props: StackedImagesPreviewProps) => {
  const { images, isHovered = false, badgeTitle, badgeSubtitle } = props;

  const imageProps = [
    useSpring({ transform: `rotate(${isHovered ? 30 : 15}deg)`, left: '35%' }),
    useSpring({ transform: `rotate(${isHovered ? 15 : 5}deg)`, left: `${isHovered ? 20 : 15}%` }),
    useSpring({ transform: `rotate(${isHovered ? -15 : -5}deg)`, left: `${isHovered ? -5 : 0}%` }),
  ];

  const hasBadge = Boolean(badgeTitle || badgeSubtitle);

  return (
    <div className={classNames(styles.sideAnimation)}>
      {hasBadge && (
        <div className={classNames(styles.badgeText)}>
          {badgeTitle && (
            <Text fontWeight={FontWeights.bold} fontSize={20}>
              {badgeTitle}
            </Text>
          )}
          {badgeSubtitle && (
            <Text uppercase={true} fontWeight={FontWeights.medium} fontSize={14}>
              {badgeSubtitle}
            </Text>
          )}
        </div>
      )}

      <div className={classNames(styles.imagesAnimation)}>
        {/* A picture still loading (an empty source) renders nothing until its source arrives. */}
        {images.map((image, index) =>
          image ? (
            <animated.img
              key={index}
              src={image}
              className={classNames(styles.image, styles[`image${index + 1}`])}
              style={imageProps[index]}
            />
          ) : null,
        )}
      </div>
    </div>
  );
};
