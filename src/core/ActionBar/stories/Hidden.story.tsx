import React from "react";
import { within, expect, waitFor } from "storybook/test";
import { Story, selectors } from "./_ActionBar.default";

export const Hidden: Story = {
  args: {
    show: false,
    templateProps: {
      template: "message",
      description: "This message should be hidden",
      type: "info",
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const container = canvas.getByTestId(selectors.container);
    await expect(container).toBeInTheDocument();
    await expect(container).not.toHaveAttribute("data-open");
    // The whole bar, with the gap under it, is below the bottom edge of the window
    await waitFor(() => expect(container.getBoundingClientRect().top).toBeGreaterThanOrEqual(innerHeight - 0.1));
  },
};