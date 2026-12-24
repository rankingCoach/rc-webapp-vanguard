import type { Meta, StoryObj } from '@storybook/react';
import { page, userEvent as browserEvents } from '@test-utils/storybook-browser-events';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { ReputationTopicCard } from './ReputationTopicCard';

const artworkSrc = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#006a85" d="M12 2 2 22h20z"/></svg>',
)}`;

const meta = {
  title: 'Vanguard/Common/ReputationTopicCard',
  component: ReputationTopicCard,
  args: {
    topicName: 'Service',
    description: 'What customers say about service',
    artworkSrc,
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
    const heading = canvas.getByRole('heading', { name: 'Service' });
    await expect(heading).toBeVisible();
    await expect(heading.previousElementSibling?.getBoundingClientRect().width).toBe(40);
    await userEvent.click(canvas.getByText('Show more'));
    await expect(canvas.getByText('Value')).toBeVisible();
    await expect(canvas.getByText('Show less')).toBeVisible();
    await waitFor(() => expect(canvasElement.getAnimations({ subtree: true })).toHaveLength(0));
    await expectClassicPaint(canvasElement, 'expanded');
  },
};

export const Simplified: Story = {
  args: { isSimplifiedView: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Rating gauge')).toBeVisible();
    await expect(canvas.getByText('Positive examples')).toBeVisible();
    await expect(canvas.queryByRole('heading', { name: 'Service' })).not.toBeInTheDocument();
    await expectClassicPaint(canvasElement, 'simplified');
  },
};


export const Disclosure: Story = {
  globals: { theme: 'dark' },
  render: (args) => (
    <>
      <button type="button">Before topics</button>
      <ReputationTopicCard {...args} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const control = canvas.getByRole('button', { name: 'Show more' });
    const rest = getComputedStyle(control).backgroundColor;
    await browserEvents.hover(control);
    await expect(getComputedStyle(control).backgroundColor).not.toBe(rest);
    await expectClassicPaint(control, 'hover');

    await browserEvents.click(control);
    expect(control.matches(':focus-visible')).toBe(false);
    expect(getComputedStyle(control).outlineStyle).toBe('none');
    await browserEvents.click(control);
    await browserEvents.click(canvas.getByRole('button', { name: 'Before topics' }));
    await browserEvents.tab();
    // The info icon beside the name may take the first stop.
    if (document.activeElement !== control) await browserEvents.tab();
    await expect(control).toHaveFocus();
    expect(control.matches(':focus-visible')).toBe(true);
    expect(getComputedStyle(control).outlineStyle).toBe('solid');
    await browserEvents.keyboard('{Enter}');
    await expect(control).toHaveAttribute('aria-expanded', 'true');
    await browserEvents.keyboard(' ');
    await expect(control).toHaveAttribute('aria-expanded', 'false');
  },
};

export const PhoneLongTexts: Story = {
  args: {
    layout: 'cards',
    topicName: 'Freundlichkeit und Hilfsbereitschaft der Mitarbeiterinnen und Mitarbeiter',
    summary: 'Kundinnen und Kunden loben die ausführliche Beratung und die schnelle Terminvereinbarung.',
    subtopicsTitle: 'Aufschlüsselung nach Unterthemen',
    showMoreLabel: 'Weitere Unterthemen anzeigen',
  },
  play: async ({ canvasElement }) => {
    const previousViewport = [window.innerWidth, window.innerHeight] as const;
    try {
      await page.viewport(360, 844);
      const card = canvasElement.querySelector<HTMLElement>('[data-testid^="reputation-topic-card"]')!;
      const { right } = card.getBoundingClientRect();
      for (const part of card.querySelectorAll('*')) {
        await expect(part.getBoundingClientRect().right, part.outerHTML.slice(0, 80)).toBeLessThanOrEqual(right + 0.5);
      }
      await expectClassicPaint(card, 'phone');
    } finally {
      await page.viewport(...previousViewport);
    }
  },
};
