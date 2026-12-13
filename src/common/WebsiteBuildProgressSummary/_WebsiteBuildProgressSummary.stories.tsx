import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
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

export const HostlessPaint: Story = {
  beforeEach: withoutStorybookTheme,
  args: {
    phases: [...meta.args.phases, { key: 'review', label: 'Reviewing the pages', state: 'upcoming' }],
    pages: [...meta.args.pages, { pageId: 'services', label: 'Services', state: 'queued' }],
  },
  play: ({ canvasElement }) => {
    expect(getComputedStyle(document.body).getPropertyValue('--fn-fg-light')).toBe('');
    const canvas = within(canvasElement);
    const root = canvas.getByTestId('website-build-progress-summary');
    const phase = (state: string) => getComputedStyle(root.querySelector(`[data-phase-state="${state}"]`)!);
    const text = (value: string) => getComputedStyle(canvas.getByText(value)).color;
    const read = () => ({
      upcoming: [phase('upcoming').borderTopWidth, phase('upcoming').borderTopColor, phase('upcoming').color],
      active: [phase('active').borderTopWidth, phase('active').borderTopColor, phase('active').color],
      done: [phase('done').borderTopColor, phase('done').backgroundColor],
      secondary: ['Preview checks pending', 'Services', 'queued'].map(text),
    });
    const expected = (border: string, muted: string, ink: string, tint: string) => ({
      upcoming: ['1px', border, muted],
      active: ['1px', ink, ink],
      done: ['rgba(0, 0, 0, 0)', tint],
      secondary: [muted, muted, muted],
    });
    const observed = readPresetStyles(read);
    expect({ light: observed.defaultLookLight, dark: observed.defaultLookDark }).toEqual({
      light: expected('oklch(0.922 0 0)', 'oklch(0.556 0 0)', 'oklch(0.145 0 0)', 'oklch(0.97 0 0)'),
      dark: expected('oklch(1 0 0 / 0.1)', 'oklch(0.708 0 0)', 'oklch(0.985 0 0)', 'oklch(0.269 0 0)'),
    });

    for (const [name, value] of Object.entries({
      '--n200': '#a1b2c3', '--fn-divider-gl': '#93a4b5', '--fn-fg': '#314253', '--fn-fg-light': '#506172',
      '--fn-fg-lightest': '#627384', '--n100': '#e5f6fa', '--fn-bg-var': '#172b43',
    })) root.style.setProperty(name, value);
    const branded = readPresetStyles(read);
    expect({ light: branded.defaultLookLight, dark: branded.defaultLookDark }).toEqual({
      light: {
        upcoming: ['1px', 'rgb(161, 178, 195)', 'rgb(80, 97, 114)'],
        active: ['1px', 'rgb(49, 66, 83)', 'rgb(49, 66, 83)'],
        done: ['rgba(0, 0, 0, 0)', 'rgb(229, 246, 250)'],
        secondary: ['rgb(80, 97, 114)', 'rgb(80, 97, 114)', 'rgb(98, 115, 132)'],
      },
      dark: {
        upcoming: ['1px', 'rgb(147, 164, 181)', 'rgb(80, 97, 114)'],
        active: ['1px', 'rgb(49, 66, 83)', 'rgb(49, 66, 83)'],
        done: ['rgba(0, 0, 0, 0)', 'rgb(23, 43, 67)'],
        secondary: ['rgb(80, 97, 114)', 'rgb(80, 97, 114)', 'rgb(80, 97, 114)'],
      },
    });
  },
};
