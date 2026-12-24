import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import React from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { type Story, StoryHost } from './_EntityListPage.default';

export default {};
const CONTROLS_KEY = 'story.entityList.empty';

const onAction = fn();

export const EmptyState: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Shows the *no items* state when the backend returns zero rows. Pass `noItemsMessage` on the `emptyState` prop, plus an optional `icon` (shown in a tinted circle), a secondary `description` line, and an `actionLabel` / `onAction` button — to give users a designed empty block with a way forward.',
      },
    },
  },
  render: () => (
    <StoryHost
      controlsKey={CONTROLS_KEY}
      controls={{ dataset: [], latencyMs: 0 }}
      pageProps={{
        emptyState: {
          icon: (
            <Icon forceSize={28} color={'var(--fn-fg-light)'}>
              {IconNames.add}
            </Icon>
          ),
          noItemsMessage: 'Nothing here yet',
          description: 'Create your first campaign to start tracking performance.',
          actionLabel: 'Create campaign',
          onAction,
        },
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText(/nothing here yet/i, undefined, { timeout: 2500 })).toBeInTheDocument();
    await expectClassicPaint(canvas.getByTestId('entity-list-empty'), 'empty state');
    const button = canvas.getByRole('button', { name: /create campaign/i });
    await userEvent.click(button);
    await expect(onAction).toHaveBeenCalled();
  },
};
