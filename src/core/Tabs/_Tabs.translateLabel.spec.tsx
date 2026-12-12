import { render } from '@test-utils/test-utils';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Tabs } from './Tabs';

// R1 review 29 F4: `translateLabel={false}` renders a host-translated string label as given, through the same Text and
// with the same inline paint as the translated string label.
describe('Tab translateLabel', () => {
  const translationsWindow = window as unknown as { TranslationsData?: Record<string, string> };
  beforeEach(() => {
    translationsWindow.TranslationsData = { One: 'Uno', Two: 'Dos' };
  });
  afterEach(() => {
    delete translationsWindow.TranslationsData;
  });
  const labels = (translateLabel?: boolean, tabIcons?: string[][]) =>
    Array.from(
      render(
        <Tabs
          tabs={['One', 'Two'].map((label, i) => ({ label, translateLabel, tabIcons: tabIcons?.[i] }))}
          value={0}
          tabConfig={{ theme: 'floating' }}
        />,
      ).container.querySelectorAll('[data-tab-label]'),
    ).map((label) => [label.textContent, label.getAttribute('style')]);

  it.each([
    ['without icons', undefined],
    ['with one icon', [['googlemaps'], ['googlesearch']]],
    [
      'with several icons',
      [
        ['googlemaps', 'googlesearch'],
        ['googlemaps', 'googlesearch'],
      ],
    ],
  ])('%s: translated by default, as given with translateLabel false, same style', (_, icons) => {
    const translated = labels(undefined, icons);
    const given = labels(false, icons);
    expect(translated.map(([text]) => text)).toEqual(['Uno', 'Dos']);
    expect(given.map(([text]) => text)).toEqual(['One', 'Two']);
    expect(given.map(([, style]) => style)).toEqual(translated.map(([, style]) => style));
  });
});
