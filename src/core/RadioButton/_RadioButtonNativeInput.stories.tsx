import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { userEvent as domUserEvent, expect, within } from 'storybook/test';
import { RadioButtonGroup } from '../RadioButtonGroup';

/**
 * Hosts drive the native radio directly (`userEvent.click(getByLabelText(...))` from `storybook/test`).
 * The input stays visually hidden and focusable, but it must accept pointer input like any native radio.
 */
const meta = {
  title: 'Vanguard/RadioButton/Native Input',
  component: RadioButtonGroup,
  args: {
    name: 'native-input',
    translate: false,
    options: [
      { labelText: 'Online only', value: 'online' },
      { labelText: 'With visits', value: 'visits' },
      { labelText: 'Pickup only', value: 'pickup' },
    ],
  },
  render: (args) => (
    <>
      <button>Before group</button>
      <RadioButtonGroup {...args} />
    </>
  ),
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

const dotBox = (input: HTMLElement) => {
  const indicator = input.nextElementSibling!;
  const dot = getComputedStyle(indicator, '::before');
  const label = input.closest('label')!.getBoundingClientRect();
  const box = input.getBoundingClientRect();
  // Geometry within the label only: a checked label turns medium weight, which legitimately reflows the row.
  return [box.x - label.x, box.y - label.y, dot.width, dot.height, dot.left, dot.top, dot.position];
};

const verifyNativeInput: Story['play'] = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const online = canvas.getByRole('radio', { name: 'Online only' });
  const visits = canvas.getByLabelText('With visits');
  const pickup = canvas.getByRole('radio', { name: 'Pickup only' });
  const resting = [online, visits, pickup].map(dotBox);

  // Visually hidden: a 1px clipped box that never wins a hit test, so it cannot take clicks meant for anything else.
  for (const input of [online, visits, pickup]) {
    const box = input.getBoundingClientRect();
    await expect([box.width, box.height]).toEqual([1, 1]);
    await expect(getComputedStyle(input).clipPath).toBe('inset(50%)');
    await expect(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)).not.toBe(input);
  }

  await domUserEvent.click(online);
  await expect(online).toBeChecked();
  await domUserEvent.click(visits);
  await expect(visits).toBeChecked();
  await expect(online).not.toBeChecked();

  await userEvent.click(canvas.getByText('Pickup only'));
  await expect(pickup).toBeChecked();
  await expect(visits).not.toBeChecked();

  await userEvent.keyboard('{ArrowLeft}');
  await expect(visits).toHaveFocus();
  await expect(visits).toBeChecked();
  await userEvent.keyboard('{ArrowLeft}');
  await expect(online).toHaveFocus();
  await expect(online).toBeChecked();

  online.blur();
  await expect([online, visits, pickup].map(dotBox)).toEqual(resting);
};

export const Classic: Story = { beforeEach: withLook(null), play: verifyNativeInput };
export const DesignLanguage: Story = { beforeEach: withLook(''), play: verifyNativeInput };
export const Default: Story = { beforeEach: withLook('default'), play: verifyNativeInput };
