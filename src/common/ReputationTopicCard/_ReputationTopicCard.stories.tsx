import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, within } from 'storybook/test';

import { ReputationTopicCard } from './ReputationTopicCard';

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
