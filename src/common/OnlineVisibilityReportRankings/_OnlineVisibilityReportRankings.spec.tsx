import { Tabs } from '@vanguard/Tabs/Tabs';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

import { OnlineVisibilityReportRankings } from './OnlineVisibilityReportRankings';

const props = {
  title: 'Top rankings', keywordLabel: 'Keyword', positionLabel: 'Position', emptyLabel: 'No rankings available',
  maps: { label: 'Google Maps', keywords: [{ name: 'bakery', position: 4, delta: 0 }] },
  organic: { label: 'Google Organic Search', keywords: [{ name: 'pastry', position: '>100', delta: 5 }] },
};

test('switches platforms and preserves nonnumeric positions', async () => {
  render(<OnlineVisibilityReportRankings {...props} layout="tabs" />);
  expect(screen.getByText('bakery')).toBeInTheDocument();
  expect(screen.queryByText('pastry')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('tab', { name: /Google Organic Search/ }));
  const table = within(screen.getByTestId('PresenceRankings_OrganicTable'));
  expect(table.getByRole('rowheader', { name: 'pastry' })).toBeVisible();
  expect(table.getByText('>100')).toBeVisible();
  expect(screen.queryByText('bakery')).not.toBeInTheDocument();
});

test('suppresses the entire view when unavailable and delegates missing-website content', () => {
  const missingWebsite = <button type="button">Add website</button>;
  const { rerender } = render(<OnlineVisibilityReportRankings {...props} unavailable missingWebsite={missingWebsite} />);
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  rerender(<OnlineVisibilityReportRankings {...props} missingWebsite={missingWebsite} />);
  expect(screen.getByRole('button', { name: 'Add website' })).toBeInTheDocument();
  expect(screen.queryByText('Top rankings')).not.toBeInTheDocument();
});

test('shows both platforms without the title or selector when the header is hidden', () => {
  render(<OnlineVisibilityReportRankings {...props} hideHeader locationSelector={<button type="button">Location</button>} />);
  expect(screen.getByRole('table', { name: 'Google Maps' })).toBeInTheDocument();
  expect(screen.getByRole('table', { name: 'Google Organic Search' })).toBeInTheDocument();
  expect(screen.queryByText('Top rankings')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Location' })).not.toBeInTheDocument();
});

// Review 28 F5: the host passes translated labels. A label must not be translated again (dictionary chain from W3's rc
// spec: a second translation turns "Maps locale" into "Other copy").
describe('host-translated platform labels are rendered once', () => {
  const translationsWindow = window as unknown as { TranslationsData?: Record<string, string> };
  const translated = { ...props, maps: { ...props.maps, label: 'Maps locale' } };
  beforeEach(() => {
    translationsWindow.TranslationsData = { 'Google Maps': 'Maps locale', 'Maps locale': 'Other copy' };
  });
  afterEach(() => {
    delete translationsWindow.TranslationsData;
  });

  test('tabs layout: the tab and the table name read the host copy', () => {
    render(<OnlineVisibilityReportRankings {...translated} layout="tabs" />);
    const tab = screen.getByRole('tab', { name: /Maps locale|Other copy/ });
    expect(within(tab).getByText('Maps locale')).toBeInTheDocument();
    expect(within(tab).queryByText('Other copy')).not.toBeInTheDocument();
    expect(screen.getByTestId('PresenceRankings_MapsTable')).toHaveAttribute('aria-label', 'Maps locale');
  });

  test('columns layout: the title and the table name read the host copy', () => {
    render(<OnlineVisibilityReportRankings {...translated} layout="columns" />);
    expect(screen.getAllByText('Maps locale').length).toBeGreaterThan(0);
    expect(screen.queryByText('Other copy')).not.toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Maps locale' })).toBeInTheDocument();
  });
});

// R1 review 29 F4: the once-rendered label keeps the paint of the 4.x string label. Tab's string path (same config,
// same icons, no dictionary) is the reference; the label element's inline style must match, selected and unselected.
describe('tab labels paint as the string label path', () => {
  const labelStyles = (root: HTMLElement) =>
    Array.from(root.querySelectorAll('[data-tab-label]')).map((label) => label.getAttribute('style'));
  const reference = () =>
    render(
      <Tabs
        tabs={[
          { label: props.maps.label, value: 'maps', tabIcons: ['googlemaps'] },
          { label: props.organic.label, value: 'organic', tabIcons: ['googlesearch'] },
        ]}
        value="maps"
        tabConfig={{ theme: 'floating', tabHeight: 'small' }}
      />,
    ).container;
  const switchLook = (on: boolean) =>
    act(() => {
      if (on) document.body.setAttribute('data-design-language', '');
      else document.body.removeAttribute('data-design-language');
    });
  afterEach(() => switchLook(false));

  test.each([
    ['classic', false],
    ['design language', true],
  ])('%s: selected and unselected labels', async (_, designLanguage) => {
    switchLook(designLanguage);
    const expected = labelStyles(reference());
    expect(expected).toHaveLength(2);
    expect(expected[0]).toContain('color');
    expect(expected[1]).toContain('color');
    const view = render(<OnlineVisibilityReportRankings {...props} layout="tabs" />).container;
    expect(labelStyles(view)).toEqual(expected);
  });
});
