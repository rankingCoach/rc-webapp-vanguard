import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { ReputationReviewSourcesList } from './ReputationReviewSourcesList';

// W3 F5 family: a group `title` is caller text, already translated, in every layout. A two-step dictionary
// (key -> text -> other text) shows a second translation as the wrong word.
const translationsWindow = window as unknown as { TranslationsData?: Record<string, string> };
beforeEach(() => {
  translationsWindow.TranslationsData = {
    'Review providers key': 'Review providers',
    'Review providers': 'Translated twice',
  };
});
afterEach(() => {
  delete translationsWindow.TranslationsData;
});

const groups = [{ id: 'main', title: 'Review providers', items: [<p key="google">Google</p>] }];

test.each(['panel', 'cards'] as const)(
  '%s layout prints the group title as given, translated once by the caller',
  (layout) => {
    render(<ReputationReviewSourcesList layout={layout} groups={groups} />);
    expect(screen.getByText('Review providers')).toBeInTheDocument();
    expect(screen.queryByText('Translated twice')).not.toBeInTheDocument();
  },
);

// Package 7 (watchdog decision): the title is trusted markup, as in 4.x, where translated group titles rendered as
// markup. Translations come from the database, so escaping could print tags on screen for some locale.
test.each(['panel', 'cards'] as const)('%s layout renders a markup title once, as markup', (layout) => {
  render(<ReputationReviewSourcesList layout={layout} groups={[{ ...groups[0], title: 'A <b>bold</b> &amp; co' }]} />);
  const bold = screen.getByText('bold', { selector: 'b' });
  expect(bold.parentElement).toHaveTextContent(/^A bold & co$/);
  expect(screen.queryByText(/<b>|&amp;/)).not.toBeInTheDocument();
  expect(screen.getAllByText('bold', { selector: 'b' })).toHaveLength(1);
});
