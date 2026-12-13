import type { Meta, StoryObj } from '@storybook/react-vite';
import { withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import { expect, fn, userEvent, within } from 'storybook/test';
import { EditWebsiteForm } from './index';

const meta = {
  title: 'Vanguard/EditWebsiteForm',
  component: EditWebsiteForm,
  args: {
    websiteUrl: 'https://example.test',
    cmsOptions: ['WordPress', 'Wix'],
    selectedCms: 'WordPress',
    onCmsChange: fn(),
    onManageProjects: fn(),
  },
  decorators: [
    (Story, { parameters }) => (
      <VanguardThemeProvider config={{ preset: parameters.defaultLook ? 'default' : 'classic', ownSwitch: true }}>
        <Story />
      </VanguardThemeProvider>
    ),
  ],
} satisfies Meta<typeof EditWebsiteForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ClassicDrawer: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const url = canvas.getByRole('textbox', { name: /^Business website/ });
    await expect(url.tagName).toBe('INPUT');
    await expect(url).toBeDisabled();
    await expect(url).toHaveValue(args.websiteUrl);
    await userEvent.click(canvas.getByRole('button', { name: 'How to change your domain' }));
    const projects = await canvas.findByRole('link', { name: 'Manage Projects' });
    await expect(projects.tagName).toBe('A');
    await userEvent.click(projects);
    await expect(args.onManageProjects).toHaveBeenCalledOnce();
  },
};

export const HostlessModalBody: Story = {
  parameters: { defaultLook: true },
  globals: { theme: 'dark' },
  beforeEach: withoutStorybookTheme,
  args: { showFooterButtons: false, allowDomainChange: false },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const cms = canvas.getByRole('combobox');
    await expect(cms).toBeVisible();
    await expect(cms).toHaveTextContent('WordPress');
    await userEvent.click(cms);
    await userEvent.click(await within(canvasElement.ownerDocument.body).findByRole('option', { name: 'Wix' }));
    await expect(args.onCmsChange).toHaveBeenCalledOnce();
    await expect(args.onCmsChange).toHaveBeenCalledWith('Wix');
    await expect(canvas.queryByRole('button', { name: 'How to change your domain' })).not.toBeInTheDocument();
    await expect(canvas.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  },
};
