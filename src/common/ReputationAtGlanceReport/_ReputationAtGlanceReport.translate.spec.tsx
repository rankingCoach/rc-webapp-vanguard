import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { ReputationAtGlanceReport } from './ReputationAtGlanceReport';

// W3 F5 family (G1 sweep): `title` is caller text, already translated, in every layout. A two-step dictionary
// (key -> text -> other text) shows a second translation as the wrong word.
const translationsWindow = window as unknown as { TranslationsData?: Record<string, string> };
beforeEach(() => {
  translationsWindow.TranslationsData = {
    'Reputation key': 'Reputation at a glance',
    'Reputation at a glance': 'Translated twice',
  };
});
afterEach(() => {
  delete translationsWindow.TranslationsData;
});

test.each(['panel', 'cards'] as const)(
  '%s layout prints the title as given, translated once by the caller',
  (layout) => {
    render(
      <ReputationAtGlanceReport
        layout={layout}
        title="Reputation at a glance"
        analysisTitle="Analysis"
        gauge={<p>Gauge</p>}
      />,
    );
    expect(screen.getByText('Reputation at a glance')).toBeInTheDocument();
    expect(screen.queryByText('Translated twice')).not.toBeInTheDocument();
  },
);

// Review 30 F4: `title` is trusted markup (the 4.x donor title was "Your rating <em>at a glance</em>").
test.each(['panel', 'cards'] as const)('%s layout renders a markup title as markup', (layout) => {
  render(
    <ReputationAtGlanceReport
      layout={layout}
      title="Your rating <em>at a glance</em>"
      analysisTitle="Analysis"
      gauge={<p>Gauge</p>}
    />,
  );
  const em = screen.getByText('at a glance', { selector: 'em' });
  expect(em.parentElement).toHaveTextContent('Your rating at a glance');
  expect(screen.queryByText(/<em>/)).not.toBeInTheDocument();
});
