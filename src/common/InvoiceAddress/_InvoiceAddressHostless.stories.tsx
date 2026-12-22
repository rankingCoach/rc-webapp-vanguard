import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { InvoiceAddress } from './InvoiceAddress';

export default { title: 'Vanguard/InvoiceAddress/Hostless' };

export const AddressInk: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <InvoiceAddress invoiceCompanyName="Linden Cafe" formattedAddress="112 Oak Street" />
      <span data-testid="role" style={{ color: 'var(--vgk-role-fg-muted)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const target = canvas.getByTestId('address');
    const role = canvas.getByTestId('role');
    const paint = readPresetStyles(() => getComputedStyle(target).color === getComputedStyle(role).color);
    expect.soft(paint.defaultLookLight).toBe(true);
    expect(paint.defaultLookDark).toBe(true);
  },
};
