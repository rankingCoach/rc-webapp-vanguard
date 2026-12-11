import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { mapStorybookActionToProps } from '@test-utils/map-storybook-action-to-props';
import React from 'react';
import { ListPageHeader, ListPageHeaderProps } from './ListPageHeader';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/ListPage/ListPageHeader',
    component: ListPageHeader,
    extra: {
      ...disableControls(['']),
    },
    opts: {
      withRedux: true,
    },
  }),
};

/**
 * Default props of all the stories
 * If the storybook user did not add anything this will be chosen
 * */
const defaultProps: ListPageHeaderProps<any> = {
  ranges: [],
  testId: '',
  title: 'List Page Title',
  subTitle: '',
  Card: (<div></div>) as any,
  dataLength: 0,
  listState: { initialLoad: false },
} as any;

export const ListPageHeaderStory = (props: ListPageHeaderProps<any>) => {
  /**
   * Here we can add story specific props
   * */
  const propsMock = mapStorybookActionToProps(props, {
    ...defaultProps,
  });

  return (
    <div>
      <ListPageHeader {...propsMock} />
    </div>
  );
};
