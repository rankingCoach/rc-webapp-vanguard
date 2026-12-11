import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { mapStorybookActionToProps } from '@test-utils/map-storybook-action-to-props';
import React from 'react';
import { LocationCategoriesList, LocationCategoriesListProps } from './LocationCategoriesList';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/LocationCategoriesList',
    component: LocationCategoriesList,
    extra: {
      ...disableControls(['']),
    },
  }),
};

/**
 * Default props of all the stories
 * If the storybook user did not add anything this will be chosen
 * */
const defaultProps: LocationCategoriesListProps = {
  categories: { objectType: '' },
};

export const LocationCategoriesListStory = (props: LocationCategoriesListProps) => {
  /**
   * Here we can add story specific props
   * */
  const propsMock = mapStorybookActionToProps(props, {
    ...defaultProps,
  });

  return (
    <div>
      <LocationCategoriesList {...propsMock}>ImplementME</LocationCategoriesList>
    </div>
  );
};
