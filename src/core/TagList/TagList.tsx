import './TagList.scss';

import styles from './TagList.module.scss';
import { classNames } from '@helpers/classNames';
import React from 'react';
import { ComponentContainer } from '../ComponentContainer/ComponentContainer';
import { Tag, TagProps, TagVariant } from './Tag/Tag';

interface Props {
  tags?: TagProps[];
  className?: string;
  /** `chip-filled`: the small filled chip (24px, muted fill, 12px medium text, not uppercase). */
  variant?: TagVariant;
}

export const TagList = (props: Props) => {
  const { tags, className, variant = 'tag' } = props;

  return (
    <ComponentContainer
      data-slot={'tag-list'}
      data-variant={variant}
      className={classNames('TagList-container', className, variant === 'tag' ? styles.tags : styles.chips)}
    >
      {tags &&
        tags.length &&
        tags.map((tag) => {
          return <Tag {...tag} variant={variant} key={tag.id} />;
        })}
    </ComponentContainer>
  );
};
