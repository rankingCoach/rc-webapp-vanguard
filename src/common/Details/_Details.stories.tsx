import type { Meta, StoryObj } from '@storybook/react';
import { withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { Icon, IconNames } from '@vanguard/Icon';
import { Popover } from '@vanguard/Popover/Popover';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { Details } from './Details';

const meta = {
  title: 'Vanguard/Common/Details',
  component: Details,
  args: {
    title: 'Business Details',
    editLabel: 'Edit business details',
    companyName: 'Market Bakery',
    email: 'orders@example.test',
    website: { url: 'https://example.test', secure: true, securityLabel: 'Your domain uses HTTPS.' },
  },
} satisfies Meta<typeof Details>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithWebsite: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('https://example.test')).toBeVisible();
    await userEvent.hover(await canvas.findByTestId('business-profile-details-website-security'));
    await waitFor(() => expect(within(document.body).getByText('Your domain uses HTTPS.')).toBeVisible());
  },
};

export const BusinessSummary: Story = {
  args: { type: 'businessSummary' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Market Bakery')).toBeVisible();
    await expect(canvas.queryByText('https://example.test')).not.toBeInTheDocument();
  },
};


const readLockPaint = (trigger: HTMLElement) => {
  const icon = trigger.querySelector('[data-slot="icon"]')!;
  const glyph = icon.querySelector('svg')!;
  const box = (element: Element) => {
    const { width, height } = element.getBoundingClientRect();
    return [width, height];
  };
  const css = getComputedStyle(trigger);
  return {
    trigger: box(trigger),
    glyph: box(glyph),
    fill: getComputedStyle(glyph.querySelector('path') ?? glyph).fill,
    color: getComputedStyle(icon).color,
    font: css.font,
    cursor: css.cursor,
  };
};

export const ClassicWebsiteSecurityDirectChannel: Story = {
  beforeEach: () => {
    const previous = document.body.getAttribute('data-design-language');
    document.body.removeAttribute('data-design-language');
    const restoreTheme = withoutStorybookTheme();
    return () => {
      restoreTheme();
      if (previous !== null) document.body.setAttribute('data-design-language', previous);
    };
  },
  render: (args) => (
    <>
      {/* Relevant compiled declarations from rc-webapp's Direct Channel theme. */}
      <style>{`:root { --theme-typeface: 'Inter', sans-serif; --fn-bg: white; --fn-fg: #263349; --fn-fg-lightest: #869cc0; }
        body { font-family: var(--theme-typeface); }`}</style>
      <Details {...args} />
      <div data-testid="baseline-lock" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Popover message="Your domain uses HTTPS.">
          <Icon color="var(--fn-fg-lightest)">{IconNames.lock}</Icon>
        </Popover>
      </div>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = (await canvas.findByTestId('business-profile-details-website-security')).closest<HTMLElement>('[data-slot="popover-trigger"]')!;
    const baseline = canvas.getByTestId('baseline-lock').querySelector<HTMLElement>('[data-slot="popover-trigger"]')!;
    await waitFor(() => {
      expect(trigger.querySelector('svg')).toBeInTheDocument();
      expect(baseline.querySelector('svg')).toBeInTheDocument();
    });
    expect(readLockPaint(trigger)).toEqual(readLockPaint(baseline));
    expect(trigger.firstElementChild).toHaveAttribute('data-slot', 'icon');
    expect(trigger.querySelector('button, a, [tabindex]')).not.toBeInTheDocument();
  },
};
