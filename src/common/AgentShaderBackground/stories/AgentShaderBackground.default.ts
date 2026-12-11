import { StoryObj } from '@storybook/react';
import { expect, waitFor } from 'storybook/test';
import { AgentShaderBackground } from '../AgentShaderBackground';

export type Story = StoryObj<typeof AgentShaderBackground>;

/** The canvas of the shader is in the document (the picture itself is WebGL and is not asserted). */
export const expectCanvasMounted: Story['play'] = async ({ canvasElement }) => {
  await waitFor(() => expect(canvasElement.querySelector('canvas')).not.toBeNull(), { timeout: 5000 });
};
