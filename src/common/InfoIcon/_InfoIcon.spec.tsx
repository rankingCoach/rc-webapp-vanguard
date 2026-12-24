import { appScreen, render, screen } from '@test-utils/test-utils';
import { waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ModalProvider } from '@vanguard/Modal/ModalContext';
import { ModalRoot } from '@vanguard/Modal/ModalRoot/ModalRoot';
import React from 'react';
import { describe, expect, test, vi } from 'vitest';
import { InfoIcon } from './InfoIcon';

const GlyphStandIn = (props: { color?: string; hovercolor?: string }) => (
  <span data-testid={'info-icon-glyph'} data-color={props.color} data-hover-color={props.hovercolor} />
);

describe('should render info-icon', () => {
  test('should render', async () => {
    render(
      <div data-testid={'info-icon-test-id'}>
        <InfoIcon message={'message'} title={'text'} />
      </div>,
    );

    expect(await within(screen.getByTestId('info-icon-test-id')).findByTestId('info-icon')).toBeTruthy();
  });

  // Every look draws the glyph in the light text colour, also on hover: only the disc behind it darkens.
  test('should render info icon color', async () => {
    // jsdom cannot inline the SVG file; a stand-in exposes the colours Icon hands to the glyph. The test setup has
    // already loaded Icon, so the module graph is reloaded with the stand-in.
    vi.resetModules();
    vi.doMock('@vanguard/StyledSVG/StyledSVG', () => ({ StyledSVG: GlyphStandIn }));
    const { InfoIcon: InfoIconWithGlyphStandIn } = await import('./InfoIcon');

    render(
      <div data-testid={'info-icon-test-id'}>
        <InfoIconWithGlyphStandIn message={'message'} title={'text'} />
      </div>,
    );

    const glyph = await within(screen.getByTestId('info-icon-test-id')).findByTestId('info-icon-glyph');
    expect(glyph.getAttribute('data-color')).toContain('var(--fn-fg-light,');
    expect(glyph.getAttribute('data-hover-color')).toBe(glyph.getAttribute('data-color'));
    expect(screen.getByTestId('info-icon').firstElementChild).toHaveStyle({
      width: '20px',
      height: '20px',
      padding: '0px',
    });
    vi.doUnmock('@vanguard/StyledSVG/StyledSVG');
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
