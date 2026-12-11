import { act, render, screen } from '@test-utils/test-utils';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { FlatPage } from './FlatPage';

/** Behaviour knob flatPage.backLink (classic false, default true): the back link shows only in the default look. */
const page = <FlatPage title={'Page'} backLink={{ label: 'Back', onClick: () => {}, testId: 'back' }} />;

describe('FlatPage back link = behaviour knob flatPage.backLink', () => {
  afterEach(() => document.body.removeAttribute('data-design-language'));

  it('no config: follows the design-language attribute, live (as before the knob)', async () => {
    render(page);
    expect(screen.queryByTestId('back')).toBeNull();
    await act(async () => {
      document.body.setAttribute('data-design-language', '');
      await Promise.resolve();
    });
    expect(screen.getByTestId('back')).toBeInTheDocument();
  });

  it('a project can turn it off in the default look, or on in classic', () => {
    document.body.setAttribute('data-design-language', '');
    const { unmount } = render(
      <VanguardThemeProvider config={{ behaviour: { 'flatPage.backLink': false } }}>{page}</VanguardThemeProvider>,
    );
    expect(screen.queryByTestId('back')).toBeNull();
    unmount();
    render(
      <VanguardThemeProvider config={{ preset: 'classic', behaviour: { 'flatPage.backLink': true } }}>
        {page}
      </VanguardThemeProvider>,
    );
    expect(screen.getByTestId('back')).toBeInTheDocument();
  });
});
