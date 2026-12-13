import type { Meta, StoryObj } from '@storybook/react-vite';
import { page } from '@test-utils/storybook-browser-events';
import { withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { EditSocialMediaLinksForm, type SocialMediaNetwork } from './index';

const meta = {
  title: 'Vanguard/EditSocialMediaLinksForm',
  component: EditSocialMediaLinksForm,
  args: { activeNetworks: [], urls: {} },
  decorators: [
    (Story, { parameters }) => (
      <VanguardThemeProvider config={{ preset: parameters.defaultLook ? 'default' : 'classic', ownSwitch: true }}>
        <Story />
      </VanguardThemeProvider>
    ),
  ],
} satisfies Meta<typeof EditSocialMediaLinksForm>;

export default meta;
type Story = StoryObj<typeof meta>;

const EditorFixture = () => {
  const [activeNetworks, setActiveNetworks] = useState<SocialMediaNetwork[]>([]);
  const [urls, setUrls] = useState<Partial<Record<SocialMediaNetwork, string>>>({});
  return (
    <EditSocialMediaLinksForm
      activeNetworks={activeNetworks}
      urls={urls}
      onAddNetwork={(network) => setActiveNetworks((current) => [...current, network])}
      onNetworkChange={(previous, next) => {
        setActiveNetworks((current) => current.map((network) => (network === previous ? next : network)));
        setUrls((current) => ({ ...current, [previous]: '' }));
      }}
      onUrlChange={(network, value) => setUrls((current) => ({ ...current, [network]: value }))}
      onRemoveNetwork={(network) => {
        setActiveNetworks((current) => current.filter((value) => value !== network));
        setUrls((current) => ({ ...current, [network]: '' }));
      }}
    />
  );
};

export const ModalFields: Story = {
  render: () => <EditorFixture />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Add your first social media link' }));
    // rc used Render with className, which emits a span around these two column labels.
    const header = canvas.getByText('Network').closest<HTMLElement>('[aria-hidden="true"]')!;
    const reference = document.createElement('span');
    reference.className = header.className;
    reference.innerHTML = header.innerHTML;
    header.after(reference);
    try {
      const measure = (element: HTMLElement) => {
        const { display, gap, color, fontFamily, fontSize, lineHeight } = getComputedStyle(element);
        return {
          display,
          gap,
          color,
          fontFamily,
          fontSize,
          lineHeight,
          height: element.getBoundingClientRect().height,
        };
      };
      await expect(header.tagName).toBe('DIV');
      await expect(getComputedStyle(header).display).toBe('flex');
      await expect(measure(header)).toEqual(measure(reference));
    } finally {
      reference.remove();
    }
    await userEvent.type(canvas.getByRole('textbox', { name: 'Facebook URL' }), 'https://example.test/page');
    await expect(canvas.getByRole('textbox', { name: 'Facebook URL' })).toHaveValue('https://example.test/page');
    await userEvent.click(canvas.getByRole('combobox', { name: 'Facebook network' }));
    await userEvent.click(await within(canvasElement.ownerDocument.body).findByRole('option', { name: 'Instagram' }));
    await expect(canvas.getByRole('textbox', { name: 'Instagram URL' })).toHaveValue('');
    await userEvent.click(canvas.getByRole('button', { name: 'Remove Instagram' }));
    await expect(canvas.queryByRole('textbox')).not.toBeInTheDocument();
    await expect(canvas.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  },
};

export const HostlessDrawer: Story = {
  parameters: { defaultLook: true },
  globals: { theme: 'dark' },
  beforeEach: withoutStorybookTheme,
  args: {
    activeNetworks: ['facebook'],
    urls: { facebook: 'https://example.test/page' },
    showFooterButtons: true,
    savable: true,
    onSave: fn(),
    onCancel: fn(),
  },
  play: async ({ canvasElement, args }) => {
    await page.viewport(390, 844);
    const canvas = within(canvasElement);
    const network = canvas.getByRole('combobox', { name: 'Facebook network' });
    const url = canvas.getByRole('textbox', { name: 'Facebook URL' });
    await expect(url.getBoundingClientRect().top).toBeGreaterThan(network.getBoundingClientRect().bottom);
    await expect(url).toHaveValue('https://example.test/page');
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Cancel' }));
    await expect(args.onSave).toHaveBeenCalledOnce();
    await expect(args.onCancel).toHaveBeenCalledOnce();
  },
};
