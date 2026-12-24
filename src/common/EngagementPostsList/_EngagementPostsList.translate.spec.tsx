import { ListPageRefreshButton } from '@common/ListPage/ListPageRefreshButton/ListPageRefreshButton';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { EngagementPostsList } from './EngagementPostsList';

// W3 F5 family: `refresh.label` is caller text, already translated, for the classic button and for the default look's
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

test('the empty attribute keeps the classic refresh link above the list', () => {
  document.body.setAttribute('data-design-language', '');
  render(<EngagementPostsList refresh={refresh} renderList={renderList} />);
  expect(screen.getByRole('button', { name: 'Refresh posts' })).toHaveTextContent('Refresh posts');
  expect(document.querySelector('[data-testid="engagement-posts-refresh-button"]')).toBeNull();
});

test('classic: the refresh button prints the label as given', () => {
  render(<EngagementPostsList refresh={refresh} renderList={renderList} />);
  expect(screen.getByRole('button', { name: 'Refresh posts' })).toBeInTheDocument();
  expect(screen.queryByText('Translated twice')).not.toBeInTheDocument();
});

test('default look: the header refresh names and labels itself with the label as given', async () => {
  document.body.setAttribute('data-design-language', 'default');
  render(<EngagementPostsList refresh={refresh} renderList={renderList} />);
  const button = screen.getByRole('button');
  expect(button).toHaveAccessibleName('Refresh posts');
  fireEvent.mouseOver(button);
  expect(await screen.findByText('Refresh posts')).toBeInTheDocument();
  expect(screen.queryByText('Translated twice')).not.toBeInTheDocument();
});

// Review 30 F4: `refresh.label` is trusted markup (the 4.x donor rendered the translated label as markup). Both buttons
// render the tags; the accessible name is the label's text content.
const markupRefresh = { ...refresh, label: '<b>EU</b> updates' };

test('classic: the refresh button renders a markup label as markup', () => {
  render(<EngagementPostsList refresh={markupRefresh} renderList={renderList} />);
  const button = screen.getByRole('button');
  expect(button.querySelector('b')).toHaveTextContent('EU');
  expect(button).toHaveAccessibleName('EU updates');
});

test('default look: the header refresh renders the markup tooltip and names itself with the text content', async () => {
  document.body.setAttribute('data-design-language', 'default');
  render(<EngagementPostsList refresh={markupRefresh} renderList={renderList} />);
  const button = screen.getByRole('button');
  expect(button).toHaveAccessibleName('EU updates');
  fireEvent.mouseOver(button);
  const bold = await screen.findByText('EU', { selector: 'b' });
  expect(bold.parentElement).toHaveTextContent('EU updates');
  expect(screen.queryByText(/<b>/)).not.toBeInTheDocument();
});
