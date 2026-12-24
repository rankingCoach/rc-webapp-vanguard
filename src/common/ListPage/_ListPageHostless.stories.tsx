import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { ListPageCheckboxFilter } from './ListPageFilters/ListPageCheckboxFilter';
import { ListPageSwitchFilter } from './ListPageFilters/ListPageSwitchFilter';
import { ListPageActions } from './ListPageHeaderWithActions/ListPageActions/ListPageActions';
import styles from './ListPageHeaderWithActions/ListPageHeaderWithActions.module.scss';

export default { title: 'Vanguard/ListPage/Hostless filters' };

const filters = {
  automaticRequest: true,
  elements: [
    new ListPageCheckboxFilter({
      name: 'Channels', queryParam: 'channels', options: [{ name: 'google', labelText: 'Google', elementsCount: 3 }],
    }),
    new ListPageSwitchFilter({
      name: 'Status', queryParam: 'status', options: [{ name: 'enabled', labelText: 'Active', elementsCount: 5 }],
    }),
  ],
};

export const FilterPaint: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <ListPageActions
        title="Review sources"
        subTitle=""
        Card={() => null}
        dataLength={0}
        hasMore={false}
        refreshFunction={() => undefined}
        nextFunction={() => undefined}
        filters={filters}
        headerShowBottomLine
        showFilters
        onShowFiltersChange={() => undefined}
      />
      <div data-testid="roles" style={{ background: 'var(--vgk-role-surface-variant)', borderColor: 'var(--vgk-role-line)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const actions = canvas.getByTestId('ListPage_Actions');
    const filters = actions.querySelector(`.${styles.checkboxesContainer}.${styles.line}`)!;
    const roles = canvas.getByTestId('roles');
    const read = readPresetStyles(() => {
      const expected = getComputedStyle(roles);
      return {
        header: getComputedStyle(actions).borderBottomColor === expected.borderColor,
        filters: getComputedStyle(filters).borderTopColor === expected.borderColor,
        checkbox: getComputedStyle(within(filters as HTMLElement).getByText('3')).backgroundColor === expected.backgroundColor,
        switch: getComputedStyle(within(filters as HTMLElement).getByText('5')).backgroundColor === expected.backgroundColor,
      };
    });
    const wanted = { header: true, filters: true, checkbox: true, switch: true };
    expect.soft(read.defaultLookLight).toEqual(wanted);
    expect(read.defaultLookDark).toEqual(wanted);
  },
};
