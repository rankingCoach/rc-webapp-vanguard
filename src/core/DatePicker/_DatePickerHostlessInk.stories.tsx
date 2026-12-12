import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { DatePicker } from './DatePicker';

const meta = { title: 'Vanguard/DatePicker/Hostless ink', component: DatePicker } satisfies Meta<typeof DatePicker>;
export default meta;
type Story = StoryObj<typeof DatePicker>;

export const HostlessTriggerInk: Story = {
  args: { value: new Date(2026, 3, 10).getTime() },
  beforeEach: withoutStorybookTheme,
  render: (args) => (
    <div>
      <DatePicker {...args} label="Date" />
      <div style={{ '--fn-fg': '#123456' } as CSSProperties}>
        <DatePicker {...args} label="Hosted date" />
      </div>
    </div>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const triggers = ['Date', 'Hosted date'].map((name) => canvas.getByRole('group', { name: new RegExp(`^${name}`) }));
    for (const trigger of triggers) trigger.style.setProperty('transition', 'none', 'important');
    const read = () => triggers.map((trigger) => getComputedStyle(trigger).color);
    const host = 'rgb(18, 52, 86)';
    expect(readPresetStyles(read)).toEqual({
      designLanguageLight: ['rgb(0, 0, 0)', host], designLanguageDark: ['rgb(255, 255, 255)', host],
      shadcnLight: ['oklch(0.145 0 0)', host], shadcnDark: ['oklch(0.985 0 0)', host],
    });
  },
};

export const HostlessCalendarIcon: Story = {
  args: { locale: 'en_US', value: new Date(2026, 3, 10).getTime() },
  beforeEach: withoutStorybookTheme,
  render: (args) => (
    <>
      <DatePicker {...args} />
      <div style={{ '--n500': '#123456' } as CSSProperties}>
        <DatePicker {...args} />
      </div>
    </>
  ),
  play: async ({ canvasElement }) => {
    const paths = await waitFor(() => {
      const glyphs = Array.from(canvasElement.querySelectorAll('[data-slot="icon"] svg path'));
      expect(glyphs).toHaveLength(2);
      return glyphs;
    });
    const read = () => paths.map((path) => getComputedStyle(path).fill);
    const host = 'rgb(18, 52, 86)';
    expect(readPresetStyles(read)).toEqual({
      designLanguageLight: ['none', host],
      designLanguageDark: ['none', host],
      shadcnLight: ['oklch(0.556 0 0)', host],
      shadcnDark: ['oklch(0.708 0 0)', host],
    });
  },
};

const openPaper = async (canvasElement: HTMLElement) => {
  await userEvent.click(within(canvasElement).getByRole('group'));
  const dialog = await within(document.body).findByRole('dialog');
  const paper = dialog.querySelector<HTMLElement>('.MuiPickersPopper-paper');
  if (!paper) throw new Error('Expected the desktop calendar paper');
  return paper;
};

export const HostlessPaperSurface: Story = {
  beforeEach: withoutStorybookTheme,
  play: async ({ canvasElement }) => {
    const paper = await openPaper(canvasElement);
    const read = () => getComputedStyle(paper).backgroundColor;
    expect(readPresetStyles(read).shadcnLight).toBe('oklch(1 0 0)');
    expect(readPresetStyles(read).shadcnDark).toBe('oklch(0.205 0 0)');
    paper.style.setProperty('--fn-bg-surface', 'pink');
    expect(readPresetStyles(read)).toEqual({
      designLanguageLight: 'rgb(255, 255, 255)',
      designLanguageDark: 'rgb(255, 192, 203)',
      shadcnLight: 'rgb(255, 192, 203)',
      shadcnDark: 'rgb(255, 192, 203)',
    });
  },
};

export const HostlessPaperShadow: Story = {
  beforeEach: withoutStorybookTheme,
  render: (args) => (
    <>
      <DatePicker {...args} />
      <span data-testid="picker-shadow-reference" />
    </>
  ),
  play: async ({ canvasElement }) => {
    const paper = await openPaper(canvasElement);
    const sample = within(canvasElement).getByTestId('picker-shadow-reference');
    const read = () => getComputedStyle(paper).boxShadow === getComputedStyle(sample).boxShadow;
    const expectOverlay = () => {
      const observed = readPresetStyles(read);
      expect(observed.shadcnLight).toBe(true);
      expect(observed.shadcnDark).toBe(true);
    };
    const shadow = (color: string) => {
      const ink = `rgb(from ${color} r g b / 0.1)`;
      return `0 4px 6px -1px ${ink}, 0 2px 4px -2px ${ink}`;
    };
    sample.style.boxShadow = shadow('black');
    expectOverlay();
    paper.style.setProperty('--fn-shadow', '#123456');
    sample.style.boxShadow = shadow('#123456');
    expectOverlay();
  },
};
