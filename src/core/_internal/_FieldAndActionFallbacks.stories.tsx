import type { StoryObj } from '@storybook/react-vite';
import { ConfirmModal } from '@vanguard/StandardModals/ConfirmModal/ConfirmModal';
import { StatusBadge } from '@vanguard/StatusBadge/StatusBadge';
import { Tag } from '@vanguard/TagList/Tag/Tag';
import { Textarea } from '@vanguard/Textarea/Textarea';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import { InputBase } from './InputBase/InputBase';

export default { title: 'Vanguard/Field and action colour fallbacks' };

const colours = (
  scheme: 'light' | 'dark', surface: string, muted: string, danger: string, confirmFill: string, confirmHover: string,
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
      <Textarea id="summary" label="Summary" counter maxLength={30} defaultValue="Draft" />
      <InputBase id="profile-name" label="Profile name" />
      <InputBase
        id="invalid-email"
        label="Email"
        formconfig={{ _inputRef: { current: null }, hasError: true, errors: ['Enter a valid email address'] }}
      />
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
    const input = canvas.getByLabelText(/^Profile name/);
    const focused = input.closest('.MuiOutlinedInput-root')!;
    const invalid = canvas.getByLabelText(/^Email/).closest('.MuiOutlinedInput-root')!;
    const confirm = canvas.getByRole('button', { name: 'Yes' });
    const theme = {
      '--fn-bg-surface': '#123456',
      '--fn-fg-light': '#234567',
      '--e500': '#345678',
      '--e900': '#456789',
      '--n400': 'initial',
    };
    const check = (fill: string, colour: string, ring: string) => expect({
      badge: getComputedStyle(canvas.getByText('Draft status')).color,
      tag: getComputedStyle(canvas.getByText('Public directory')).color,
      counter: getComputedStyle(root.querySelector('.vanguard-input-counter')!).color,
      focusFill: getComputedStyle(focused).backgroundColor,
      errorFill: getComputedStyle(invalid).backgroundColor,
      errorRing: getComputedStyle(invalid).boxShadow,
    }).toEqual({
      badge: colour,
      tag: colour,
      counter: colour,
      focusFill: fill,
      errorFill: fill,
      errorRing: `${fill} 0px 0px 0px 2px, ${ring} 0px 0px 0px 4px`,
    });
    const checkConfirmHover = async (fill: string, shade: string) => {
      probe.style.backgroundColor = `color-mix(in srgb, ${fill} 88%, ${shade})`;
      await userEvent.hover(confirm);
      await waitFor(() => expect(getComputedStyle(confirm).backgroundColor).toBe(getComputedStyle(probe).backgroundColor));
      await userEvent.unhover(confirm);
    };

    try {
      Object.keys(theme).forEach((name) => root.style.setProperty(name, 'initial'));
      await checkConfirmHover(confirmFill, confirmHover);
      input.focus();
      await waitFor(() => check(surface, muted, danger));

      Object.entries(theme).forEach(([name, value]) => root.style.setProperty(name, value));
      await waitFor(() => check('rgb(18, 52, 86)', 'rgb(35, 69, 103)', 'rgb(52, 86, 120)'));
      await checkConfirmHover('#345678', '#456789');
    } finally {
      input.blur();
      Object.keys(theme).forEach((name) => root.style.removeProperty(name));
      probe.removeAttribute('style');
    }
  },
});

export const Light = colours('light', 'rgb(255, 255, 255)', 'rgb(80, 101, 134)', 'rgb(244, 64, 52)', '#f44034', '#5c0a05');
export const Dark = colours('dark', 'rgb(24, 33, 47)', 'rgb(185, 197, 216)', 'rgb(255, 82, 66)', '#ff5242', '#ffece6');
