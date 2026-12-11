import React from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { type Story, StoryHost, waitForRows } from './_EntityListPage.default';
import { CAMPAIGN_DATA } from './_fixtures/campaign.data';

export default {};

const CONTROLS_KEY = 'story.entityList.customSearchCell';

export const CustomSearchCell: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "A column's per-column filter doesn't have to be a text input — pass a custom `SearchCell` (here a `<Select>` for status) when an enum or constrained choice gives users a better experience than free typing.",
      },
    },
  },
  render: () => (
    <StoryHost
      controlsKey={CONTROLS_KEY}
      controls={{ dataset: CAMPAIGN_DATA, latencyMs: 0 }}
      pageProps={{ description: 'The Status column uses a <Select> as its search input.' }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitForRows(canvas, 5);
    await expect(canvas.queryAllByText(/^Paused$/).length).toBeGreaterThan(0);

    const combobox = canvasElement.querySelector(`[role="combobox"]`) as HTMLElement | null;
    expect(combobox).not.toBeNull();
    await userEvent.click(combobox!);

    const body = within(canvasElement.ownerDocument.body);
    const activeOpt = await body.findByRole('option', { name: /^active$/i });
    await userEvent.click(activeOpt);

    // More than a page of campaigns is active, so the row count stays the same: only active rows are left.
    await waitFor(
      async () => {
        expect(canvas.queryAllByText(/#\d+/).length).toBeGreaterThan(0);
        for (const otherStatus of [/^Paused$/, /^Draft$/, /^Archived$/]) {
          expect(canvas.queryAllByText(otherStatus)).toHaveLength(0);
        }
      },
      { timeout: 2500 },
    );
  },
};
