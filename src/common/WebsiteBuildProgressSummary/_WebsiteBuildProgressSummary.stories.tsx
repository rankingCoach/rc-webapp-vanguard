import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { WebsiteBuildProgressSummary } from './WebsiteBuildProgressSummary';

const meta = {
  title: 'Components/WebsiteBuildProgressSummary',
  component: WebsiteBuildProgressSummary,
  args: {
    status: { tone: 'working', badge: 'Building', text: 'Writing your pages' },
    quality: 'Preview checks pending',
    phases: [
      { key: 'plan', label: 'Planning the pages', state: 'done' },
      { key: 'write', label: 'Writing the pages', state: 'active' },
    ],
    pages: [
      { pageId: 'home', label: 'Home', state: 'done' },
      { pageId: 'contact', label: 'Contact', state: 'writing' },
    ],
  },
} satisfies Meta<typeof WebsiteBuildProgressSummary>;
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
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Planning the pages')).toBeVisible();
    await expect(canvas.getByText('Contact')).toBeVisible();
    await expect(canvas.getByText('Building')).toBeVisible();
  },
};
export const DesignLanguage: Story = { ...Classic, beforeEach: look(true), globals: { theme: 'dark' } };
