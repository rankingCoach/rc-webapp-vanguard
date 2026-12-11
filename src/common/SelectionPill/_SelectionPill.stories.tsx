import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Text } from '@vanguard/Text/Text';
import { expect, within } from 'storybook/test';
import { SelectionPill } from './SelectionPill';

// Vanguard's Storybook has no rcDesignLanguage toolbar yet: the story sets the body attribute itself.
const withDesignLanguageAttribute = () => {
  document.body.setAttribute('data-design-language', '');
  return () => document.body.removeAttribute('data-design-language');
};

type Story = StoryObj<typeof SelectionPill>;

const meta = SbDecorator({
  title: 'BuildingBlocks/SelectionPill',
  component: SelectionPill,
});
export default { ...meta };

const noop = () => undefined;

const CONTACTS = Array.from({ length: 24 }, (unused, rowIndex) => `contact-${rowIndex + 1}@example.com`);

/** A list taller than the view with the pill after it, as SWP-24 draws it: the pill sticks to the bottom edge. */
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

/** The pill under the design language: white, the pop shadow, a pill radius, sticky to the bottom. */
export const DesignLanguageOn: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: renderPill,
  play: async ({ canvasElement }) => {
    const pill = await within(canvasElement).findByTestId('selection-pill');
    await expect(within(pill).getByTestId('selection-pill-count')).toHaveTextContent('2 selected');
    await expect(getComputedStyle(pill.parentElement as HTMLElement).position).toBe('sticky');
    await expect(getComputedStyle(pill).boxShadow).not.toBe('none');
  },
};

/** Design language off: the part is only rendered under the design language; it renders, unscoped, the same. */
export const DesignLanguageOff: Story = {
  render: renderPill,
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByTestId('selection-pill')).toBeInTheDocument();
  },
};

/** No selection: nothing renders. */
export const NothingSelected: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <SelectionPill count={0} clearLabel={'Deselect all'} onClear={noop} testId={'selection-pill'} />,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByTestId('selection-pill')).toBeNull();
  },
};

/** The phone: the pill takes the full width, the actions wrap under the count. */
export const Phone: Story = {
  beforeEach: withDesignLanguageAttribute,
  parameters: { viewport: { defaultViewport: 'mobile2' } },
  render: renderPill,
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByTestId('selection-pill')).toBeInTheDocument();
  },
};
