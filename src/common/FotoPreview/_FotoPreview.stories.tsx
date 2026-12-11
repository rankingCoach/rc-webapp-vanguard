import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { FotoPreview } from './FotoPreview';

const meta = { title: 'Components/FotoPreview', component: FotoPreview } satisfies Meta<typeof FotoPreview>;
export default meta;
type Story = StoryObj<typeof meta>;

const look = (enabled: boolean) => () => {
  const { body } = document;
  const previous = body.getAttribute('data-design-language');
  if (enabled) body.setAttribute('data-design-language', '');
  else body.removeAttribute('data-design-language');
  return () => {
    if (previous === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previous);
  };
};

export const Classic: Story = {
  beforeEach: look(false),
  args: { mediaItems: [] },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByRole('img')).not.toBeInTheDocument();
  },
};

const image = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2264%22 height=%2248%22/%3E';

export const DesignLanguage: Story = {
  beforeEach: look(true),
  globals: { theme: 'dark' },
  args: { mediaItems: [{ src: image }, { src: image }, { src: image }], platform: 'x', hasBorderRadius: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByRole('img')).toHaveLength(3);
  },
};
