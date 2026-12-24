import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Text } from '@vanguard/Text/Text';
import { expect, within } from 'storybook/test';
import { SelectionPill } from './SelectionPill';

type Story = StoryObj<typeof SelectionPill>;

const meta = SbDecorator({
  title: 'BuildingBlocks/SelectionPill',
  component: SelectionPill,
});
export default { ...meta };

const noop = () => undefined;

const CONTACTS = Array.from({ length: 24 }, (unused, rowIndex) => `contact-${rowIndex + 1}@example.com`);

/** A list taller than the view with the pill after it: it sticks to the bottom edge. */
const renderPill = () => (
  <div style={{ padding: 24 }}>
    {CONTACTS.map((contact) => (
      <div key={contact} style={{ padding: '12px 0', borderBottom: '1px solid var(--fn-divider-gl)' }}>
        <Text translate={false}>{contact}</Text>
      </div>
    ))}
    <SelectionPill count={2} clearLabel={'Deselect all'} onClear={noop} testId={'selection-pill'}>
      <Button type={ButtonTypes.muted} size={ButtonSizes.large} icon={IconNames.trash} iconPosition={'left'}>
        {'Delete'}
      </Button>
      <Button type={ButtonTypes.primary} size={ButtonSizes.large} icon={IconNames.arrowRight} iconPosition={'right'}>
        {'Send Review Requests'}
      </Button>
    </SelectionPill>
  </div>
);

const classicPill = (dark: boolean): Story => ({
  ...(dark && { globals: { theme: 'dark' } }),
  render: renderPill,
  play: async ({ canvasElement }) => {
    const pill = await within(canvasElement).findByTestId('selection-pill');
    await expect(within(pill).getByTestId('selection-pill-count')).toHaveTextContent('2 selected');
    await expect(getComputedStyle(pill.parentElement as HTMLElement).position).toBe('sticky');
    await expect(getComputedStyle(pill).boxShadow).not.toBe('none');
    // The link colour stays readable on the dark pill.
    await expect(getComputedStyle(within(pill).getByText('Deselect all')).color).toBe(
      dark ? 'rgb(109, 179, 255)' : 'rgb(0, 98, 255)',
    );
    await expectClassicPaint(pill, 'selection pill');
  },
});

/** A white pill with a soft shadow, sticky to the bottom. */
export const Classic: Story = classicPill(false);
export const Dark: Story = classicPill(true);

/** No selection: nothing renders. */
export const NothingSelected: Story = {
  render: () => <SelectionPill count={0} clearLabel={'Deselect all'} onClear={noop} testId={'selection-pill'} />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByTestId('selection-pill')).toBeNull();
  },
};

/** The phone: the pill takes the full width, the actions wrap under the count and stay inside it. */
export const Phone: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  render: renderPill,
  play: async ({ canvasElement }) => {
    const pill = await within(canvasElement).findByTestId('selection-pill');
    const { left, right } = pill.getBoundingClientRect();
    for (const button of within(pill).getAllByRole('button')) {
      const box = button.getBoundingClientRect();
      await expect(box.left).toBeGreaterThanOrEqual(left);
      await expect(box.right).toBeLessThanOrEqual(right);
    }
  },
};
