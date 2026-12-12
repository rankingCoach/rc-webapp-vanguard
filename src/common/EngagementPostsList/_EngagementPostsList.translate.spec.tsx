import { ListPageRefreshButton } from '@common/ListPage/ListPageRefreshButton/ListPageRefreshButton';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { EngagementPostsList } from './EngagementPostsList';

// W3 F5 family: `refresh.label` is caller text, already translated, for the classic button and for the design-language
// header refresh (tooltip and accessible name). A two-step dictionary shows a second translation as the wrong word.
const translationsWindow = window as unknown as { TranslationsData?: Record<string, string> };
beforeEach(() => {
  translationsWindow.TranslationsData = { 'Refresh posts key': 'Refresh posts', 'Refresh posts': 'Translated twice' };
});
afterEach(() => {
  delete translationsWindow.TranslationsData;
  document.body.removeAttribute('data-design-language');
});

type Slots = Parameters<ComponentProps<typeof EngagementPostsList>['renderList']>[0];
const renderList = ({ aboveListSection, headerRefreshAction }: Slots) => (
  <>
    {headerRefreshAction && <ListPageRefreshButton action={headerRefreshAction} />}
    {aboveListSection}
  </>
);
const refresh = { label: 'Refresh posts', successMessage: 'Posts are up to date', onRefresh: () => {} };

test('classic: the refresh button prints the label as given', () => {
  render(<EngagementPostsList refresh={refresh} renderList={renderList} />);
  expect(screen.getByRole('button', { name: 'Refresh posts' })).toBeInTheDocument();
  expect(screen.queryByText('Translated twice')).not.toBeInTheDocument();
});

test('design language: the header refresh names and labels itself with the label as given', async () => {
  document.body.setAttribute('data-design-language', 'designLanguage');
  render(<EngagementPostsList refresh={refresh} renderList={renderList} />);
  const button = screen.getByRole('button');
  expect(button).toHaveAccessibleName('Refresh posts');
  fireEvent.mouseOver(button);
  expect(await screen.findByText('Refresh posts')).toBeInTheDocument();
  expect(screen.queryByText('Translated twice')).not.toBeInTheDocument();
});
