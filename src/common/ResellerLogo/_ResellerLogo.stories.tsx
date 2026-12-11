import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { mapStorybookActionToProps } from '@test-utils/map-storybook-action-to-props';
import React from 'react';
import { ResellerLogo, ResellerLogoProps } from './ResellerLogo';

export default {
  ...SbDecorator({
    title: 'vanguard/ResellerLogo',
    component: ResellerLogo,
    extra: {
      ...disableControls(['']),
    },
  }),
};

/**
 * Default props of all the stories
 * If the storybook user did not add anything this will be chosen
 * */
const defaultProps: ResellerLogoProps = {};

export const ResellerLogoStory = (props: ResellerLogoProps) => {
  /**
   * Here we can add story specific props
   * */
  const propsMock = mapStorybookActionToProps(props, {
    ...defaultProps,
  });

  return (
    <div>
      <ResellerLogo {...propsMock}>ImplementME</ResellerLogo>
    </div>
  );
};
