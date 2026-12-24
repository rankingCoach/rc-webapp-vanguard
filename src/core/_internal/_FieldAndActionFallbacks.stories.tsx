import type { StoryObj } from '@storybook/react-vite';
import { ConfirmModal } from '@vanguard/StandardModals/ConfirmModal/ConfirmModal';
import { StatusBadge } from '@vanguard/StatusBadge/StatusBadge';
import { Tag } from '@vanguard/TagList/Tag/Tag';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';

export default { title: 'Vanguard/Field and action colour fallbacks' };

const colours = (
  scheme: 'light' | 'dark', muted: string, tagMuted: string, confirmFill: string, confirmHover: string,
): StoryObj => ({
  globals: { theme: scheme },
  beforeEach: () => {
    const { body } = document;
    const previous = body.getAttribute('data-design-language');
    body.setAttribute('data-design-language', '');
    return () => {
      if (previous === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previous);
    };
  },
  render: () => (
    <div className="react-container" data-testid="field-action-fallbacks">
      <StatusBadge status="neutral" text="Draft status" />
      <Tag text="Public directory" />
      {/* the solid red confirm button is an opt-in outside the default look */}
      <VanguardThemeProvider config={{ preset: 'designLanguage', behaviour: { 'confirmModal.dangerSolid': true } }}>
        <ConfirmModal close={() => undefined} title="Delete draft" headerType="danger" />
      </VanguardThemeProvider>
      <span data-testid="confirm-colour-reference" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-color-scheme', scheme));
    const root = canvas.getByTestId('field-action-fallbacks');
    const probe = canvas.getByTestId('confirm-colour-reference');
    const confirm = canvas.getByRole('button', { name: 'Yes' });
    const theme = {
      '--fn-fg-light': '#234567',
      '--e500': '#345678',
      '--e900': '#456789',
      '--n400': 'initial',
    };
    // Only the default look paints the tag from the muted ink; the empty attribute keeps the classic tag.
    const tagInDefaultLook = () => {
      document.body.setAttribute('data-design-language', 'default');
      try {
        return getComputedStyle(canvas.getByText('Public directory')).color;
      } finally {
        document.body.setAttribute('data-design-language', '');
      }
    };
    const check = (badge: string, tag: string) => expect({
      badge: getComputedStyle(canvas.getByText('Draft status')).color,
      tag: tagInDefaultLook(),
    }).toEqual({ badge, tag });
    const checkConfirmHover = async (fill: string, shade: string) => {
      probe.style.backgroundColor = `color-mix(in srgb, ${fill} 88%, ${shade})`;
      await userEvent.hover(confirm);
      await waitFor(() => expect(getComputedStyle(confirm).backgroundColor).toBe(getComputedStyle(probe).backgroundColor));
      await userEvent.unhover(confirm);
    };

    try {
      Object.keys(theme).forEach((name) => root.style.setProperty(name, 'initial'));
      await checkConfirmHover(confirmFill, confirmHover);
      await waitFor(() => check(muted, tagMuted));

      Object.entries(theme).forEach(([name, value]) => root.style.setProperty(name, value));
      await waitFor(() => check('rgb(35, 69, 103)', 'rgb(35, 69, 103)'));
      await checkConfirmHover('#345678', '#456789');
    } finally {
      Object.keys(theme).forEach((name) => root.style.removeProperty(name));
      probe.removeAttribute('style');
    }
  },
});

export const Light = colours('light', 'rgb(80, 101, 134)', 'oklch(0.556 0 0)', '#f44034', '#5c0a05');
export const Dark = colours('dark', 'rgb(185, 197, 216)', 'oklch(0.708 0 0)', '#ff5242', '#ffece6');
