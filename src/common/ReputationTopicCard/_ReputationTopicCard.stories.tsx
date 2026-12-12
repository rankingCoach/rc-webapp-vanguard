import type { Meta, StoryObj } from '@storybook/react';
import { userEvent as browserEvents } from '@test-utils/storybook-browser-events';
import { IconNames } from '@vanguard/Icon';
import { CtaWithIcon } from '@vanguard/Table/common/CtaWithIcon/CtaWithIcon';
import { Text } from '@vanguard/Text/Text';
import { expect, waitFor, userEvent, within } from 'storybook/test';

import { ReputationTopicCard } from './ReputationTopicCard';
import styles from './ReputationTopicCard.module.scss';

const meta = {
  title: 'Vanguard/Common/ReputationTopicCard',
  component: ReputationTopicCard,
  args: {
    topicName: 'Service',
    summary: 'Customers value prompt service.',
    subtopicsTitle: 'Subtopics breakdown',
    showMoreLabel: 'Show more',
    showLessLabel: 'Show less',
    gauge: <span>Rating gauge</span>,
    examples: <span>Positive examples</span>,
    subtopics: ['Speed', 'Quality', 'Courtesy', 'Value'].map((topic) => <p key={topic}>{topic}</p>),
  },
} satisfies Meta<typeof ReputationTopicCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithSubtopics: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('heading', { name: 'Service' })).toBeVisible();
    await userEvent.click(canvas.getByText('Show more'));
    await expect(canvas.getByText('Value')).toBeVisible();
    await expect(canvas.getByText('Show less')).toBeVisible();
  },
};

export const Simplified: Story = {
  args: { isSimplifiedView: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Rating gauge')).toBeVisible();
    await expect(canvas.getByText('Positive examples')).toBeVisible();
    await expect(canvas.queryByRole('heading', { name: 'Service' })).not.toBeInTheDocument();
  },
};


const paint = (node: HTMLElement) => {
  const size = (element: Element) => {
    const { width, height } = element.getBoundingClientRect();
    return [width, height];
  };
  const css = getComputedStyle(node);
  const label = getComputedStyle(node.querySelector('.rc-text')!);
  const glyph = node.querySelector('svg')!;
  return {
    control: size(node),
    glyph: size(glyph),
    fill: getComputedStyle(glyph.querySelector('path') ?? glyph).fill,
    color: css.color,
    font: css.font,
    labelColor: label.color,
    labelFont: label.font,
    cursor: css.cursor,
    background: css.backgroundColor,
    borderRadius: css.borderRadius,
    padding: css.padding,
  };
};

export const ClassicDisclosure: Story = {
  beforeEach: () => {
    const old = document.body.getAttribute('data-design-language');
    document.body.removeAttribute('data-design-language');
    return () => {
      if (old !== null) document.body.setAttribute('data-design-language', old);
    };
  },
  render: (args) => (
    <>
      <style>{`:root { --theme-typeface: 'Inter', sans-serif; --fn-fg: #263349; }
        body { font-family: var(--theme-typeface); }`}</style>
      <button type="button">Before topics</button>
      <ReputationTopicCard {...args} />
      <div data-testid="donor-cta">
        <CtaWithIcon icon={IconNames.caretDown} iconColor="var(--fn-fg)" position="right">
          <div style={{ position: 'relative' }}><Text textAlign="center">Show more</Text></div>
        </CtaWithIcon>
      </div>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const control = canvas.getByRole('button', { name: 'Show more' });
    const donor = canvas.getByTestId('donor-cta').firstElementChild as HTMLElement;
    await waitFor(() => {
      expect(control.querySelector('svg')).toBeInTheDocument();
      expect(donor.querySelector('svg')).toBeInTheDocument();
    });
    const reference = donor.cloneNode(true) as HTMLElement;
    reference.classList.add(styles.topicCardShowMore);
    const measured = paint(control);
    control.replaceWith(reference);
    try {
      expect(measured).toEqual(paint(reference));
    } finally {
      reference.replaceWith(control);
    }

    await browserEvents.click(control);
    expect(control.matches(':focus-visible')).toBe(false);
    expect(getComputedStyle(control).outlineStyle).toBe('none');
    await browserEvents.click(control);
    await browserEvents.click(canvas.getByRole('button', { name: 'Before topics' }));
    await browserEvents.tab();
    await expect(control).toHaveFocus();
    expect(control.matches(':focus-visible')).toBe(true);
    expect(getComputedStyle(control).outlineStyle).toBe('solid');
    await browserEvents.keyboard('{Enter}');
    await expect(control).toHaveAttribute('aria-expanded', 'true');
    await browserEvents.keyboard(' ');
    await expect(control).toHaveAttribute('aria-expanded', 'false');
  },
};
