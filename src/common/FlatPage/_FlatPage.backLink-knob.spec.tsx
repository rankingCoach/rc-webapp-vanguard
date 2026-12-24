import { render, screen } from '@test-utils/test-utils';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { FlatPage } from './FlatPage';

/** Behaviour knob flatPage.backLink: on in every look, a project can turn it off. */
const page = <FlatPage title={'Page'} backLink={{ label: 'Back', onClick: () => {}, testId: 'back' }} />;

describe('FlatPage back link = behaviour knob flatPage.backLink', () => {
  afterEach(() => document.body.removeAttribute('data-design-language'));

  it.each([null, '', 'default'])('no config: shows with the look attribute %j', (look) => {
    if (look !== null) document.body.setAttribute('data-design-language', look);
    render(page);
    expect(screen.getByTestId('back')).toBeInTheDocument();
  });

  it.each(['classic', 'designLanguage', 'default'] as const)('a project can turn it off in preset %s', (preset) => {
    render(
      <VanguardThemeProvider config={{ preset, behaviour: { 'flatPage.backLink': false } }}>
        {page}
      </VanguardThemeProvider>,
    );
    expect(screen.queryByTestId('back')).toBeNull();
  });
});
