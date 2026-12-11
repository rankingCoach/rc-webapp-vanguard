import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { mapStorybookActionToProps } from '@test-utils/map-storybook-action-to-props';
import React from 'react';
import { LocationServiceAreasList, LocationServiceAreasListProps } from './LocationServiceAreasList';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/LocationServiceAreasList',
    component: LocationServiceAreasList,
    extra: {
      ...disableControls(['']),
    },
  }),
};

/**
 * Default props of all the stories
 * If the storybook user did not add anything this will be chosen
 * */
const defaultProps: LocationServiceAreasListProps = {};

export const LocationServiceAreasListStory = (props: LocationServiceAreasListProps) => {
  /**
   * Here we can add story specific props
   * */
  const propsMock = mapStorybookActionToProps(props, {
    ...defaultProps,
  });

  return (
    <div>
      <LocationServiceAreasList {...propsMock}>ImplementME</LocationServiceAreasList>
    </div>
  );
};
