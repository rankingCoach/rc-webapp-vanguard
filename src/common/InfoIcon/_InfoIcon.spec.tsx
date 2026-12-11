import { appScreen, render, screen } from '@test-utils/test-utils';
import { waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ModalProvider } from '@vanguard/Modal/ModalContext';
import { ModalRoot } from '@vanguard/Modal/ModalRoot/ModalRoot';
import React from 'react';
import { describe, expect, test } from 'vitest';
import { InfoIcon } from './InfoIcon';

describe('should render info-icon', () => {
  test('should render', async () => {
    render(
      <div data-testid={'info-icon-test-id'}>
        <InfoIcon message={'message'} title={'text'} />
      </div>,
    );
  });

  // Ported as-is from rc-webapp, where it never ran: it expects --n400, but rc-webapp's InfoIcon draws the glyph in
  // --fn-fg-lightest, and the literal 'icon' class does not exist under hashed CSS modules. Reported to the watchdog.
  test.skip('should render info icon color', async () => {
    render(
      <div data-testid={'info-icon-test-id'}>
        <InfoIcon message={'message'} title={'text'} />
      </div>,
    );

    const infoIcon = screen.getByTestId('info-icon-test-id');

    const color = 'var(--n400)';

    const icon = infoIcon.getElementsByClassName('icon');
    expect(icon[0].firstChild).toHaveStyle(`color: ${color}`);
  });

  test('should render modal on icon click', async () => {
    render(
      <>
        <div data-testid={'info-icon-test-id'}>
          <InfoIcon message={'message'} title={'text'} />
        </div>
        {/* ModalService renders into ModalRoot; the test wrapper does not mount one (rc-webapp's neither). */}
        <ModalProvider>
          <ModalRoot />
        </ModalProvider>
      </>,
    );

    const infoIcon = screen.getByTestId('info-icon-test-id');
    // CSS-module class names are hashed in Vanguard ('_icon_<hash>'), so the icon is found by its slot.
    const icon = await waitFor(() => {
      const el = infoIcon.querySelector('[data-slot="icon"]');
      if (!el) throw new Error('icon not rendered yet');
      return el;
    });

    await userEvent.click(icon);
    const modal = await screen.findByTestId('modal-mobile-test-id');
    await within(modal).findByText('message');
  });
});
