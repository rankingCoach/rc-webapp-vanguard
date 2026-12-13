import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { userEvent as domUserEvent, expect, within } from 'storybook/test';
import { RadioButtonGroup } from '../RadioButtonGroup';

/**
 * Review 61 note, after 8647740e removed `pointer-events: none` from `.RadioButton-input`: in every look the enabled
 * native radio takes pointer input (red if the rule returns: user-event refuses to click through it), and a disabled
 * native radio neither activates nor changes checked state, clicked directly or through its label text.
 */
const meta = {
  title: 'Vanguard/RadioButton/Disabled Native Input',
  component: RadioButtonGroup,
  args: {
    name: 'disabled-native-input',
    translate: false,
    defaultValue: 'first',
    options: [
      { labelText: 'First', value: 'first' },
      { labelText: 'Second', value: 'second' },
      { labelText: 'Locked', value: 'locked', disabled: true },
    ],
  },
} satisfies Meta<typeof RadioButtonGroup>;
export default meta;
type Story = StoryObj<typeof meta>;

const withLook = (look: string | null) => () => {
  const prior = document.body.getAttribute('data-design-language');
  if (look === null) document.body.removeAttribute('data-design-language');
  else document.body.setAttribute('data-design-language', look);
  return () => {
    if (prior === null) document.body.removeAttribute('data-design-language');
    else document.body.setAttribute('data-design-language', prior);
  };
};

const verifyDisabledNativeInput: Story['play'] = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const [first, second, locked] = ['First', 'Second', 'Locked'].map((name) => canvas.getByRole('radio', { name }));
  await expect(first).toBeChecked();

  // Enabled: hit-testable by pointer.
  await expect(getComputedStyle(second).pointerEvents).not.toBe('none');
  await domUserEvent.click(second);
  await expect(second).toBeChecked();
  await expect(first).not.toBeChecked();

  // Disabled: no activation, no checked change, no focus; directly and through the label text (real pointer).
  await expect(locked).toBeDisabled();
  await domUserEvent.click(locked, { pointerEventsCheck: 0 });
  // force: Playwright retargets label text to its disabled control and would wait for it to become enabled; the real
  // pointer events are still dispatched at the label text, and the browser must not activate the disabled radio.
  await userEvent.click(canvas.getByText('Locked'), { force: true });
  await expect(locked).not.toBeChecked();
  await expect(locked).not.toHaveFocus();
  await expect(second).toBeChecked();
};

export const Classic: Story = { beforeEach: withLook(null), play: verifyDisabledNativeInput };
export const DesignLanguage: Story = { beforeEach: withLook(''), play: verifyDisabledNativeInput };
export const Default: Story = { beforeEach: withLook('default'), play: verifyDisabledNativeInput };
