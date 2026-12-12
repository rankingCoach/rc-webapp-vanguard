import styles from './LocationServiceAreasList.module.scss';
import { mt1 } from '@globalStyles';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Render } from '@vanguard/Render/Render';
import { TagProps, TagType } from '@vanguard/TagList';
import { TagList } from '@vanguard/TagList/TagList';
import React, { useEffect, useState } from 'react';

/** The fields read from rc-webapp's `LocationServiceAreas` model (structural, so the model is assignable). */
export type LocationServiceAreas = {
  objectType?: string | null;
  elements?: { serviceAreaId?: number | null; serviceArea?: { name?: string | null } | null }[];
};

export interface LocationServiceAreasListProps {
  serviceAreas?: LocationServiceAreas;
}

export const LocationServiceAreasList = (props: LocationServiceAreasListProps) => {
  const { serviceAreas } = props;

  const [listOfTags, setListOfTags] = useState<TagProps[]>([]);

  useEffect(() => {
    generateListOfTags();
  }, []);

  const generateListOfTags = () => {
    setListOfTags(
      serviceAreas?.elements?.reduce((tags: TagProps[], element, index) => {
        tags.push({
          id: element.serviceAreaId ?? undefined,
          type: TagType.default,
          text: element.serviceArea?.name ?? undefined,
        });
        return tags;
      }, []) ?? [],
    );
  };

  return (
    <ComponentContainer data-slot={'location-service-areas-list'}>
      <Render if={!!listOfTags.length}>
        <TagList className={mt1} tags={listOfTags} />
      </Render>
    </ComponentContainer>
  );
};
