import styles from './LocationCategoriesList.module.scss';
import { alignItemsCenter, dFlex, flexWrap, gap1, mt1 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Render } from '@vanguard/Render/Render';
import { TagProps, TagType } from '@vanguard/TagList';
import { TagList } from '@vanguard/TagList/TagList';
import { Text } from '@vanguard/Text/Text';
import React from 'react';

/** The fields read from rc-webapp's `LocationCategories` model (structural, so the model is assignable). */
export type LocationCategories = {
  objectType?: string | null;
  primary?: { id?: number | null; name?: string | null } | null;
  elements?: { id?: number | null; category?: { name?: string | null } | null }[];
};

export interface LocationCategoriesListProps {
  categories: LocationCategories;
}

export const LocationCategoriesList = (props: LocationCategoriesListProps) => {
  const { categories } = props;

  return (
    <ComponentContainer data-slot={'location-categories-list'}>
      <Render if={!!categories.primary}>
        <div className={classNames(dFlex, gap1, alignItemsCenter, flexWrap)}>
          <TagList
            className={'primary-container'}
            tags={[
              {
                id: categories.primary?.id ?? undefined,
                type: TagType.primary,
                text: categories.primary?.name ?? '',
              },
            ]}
          />
          <Text color={'--fn-fg-lightest'}>Primary category</Text>
        </div>
      </Render>

      <Render if={(categories.elements?.length ?? 0) > 1}>
        <TagList
          className={mt1}
          tags={categories.elements?.reduce((tags: TagProps[], element, index) => {
            if (index !== 0) {
              tags.push({
                id: element.id ?? undefined,
                type: TagType.default,
                text: element.category?.name ?? '',
              });
            }
            return tags;
          }, [])}
        />
      </Render>
    </ComponentContainer>
  );
};
