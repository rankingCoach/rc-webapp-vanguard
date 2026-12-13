import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { Button, ButtonTypes } from '@vanguard/Button/Button';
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
      defaultLookLight: ['oklch(0.145 0 0)', host], defaultLookDark: ['oklch(0.985 0 0)', host],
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
      defaultLookLight: ['oklch(0.556 0 0)', host],
      defaultLookDark: ['oklch(0.708 0 0)', host],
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
    expect(readPresetStyles(read)).toEqual({
      designLanguageLight: 'rgb(255, 255, 255)',
      designLanguageDark: 'rgb(255, 255, 255)',
      defaultLookLight: 'oklch(1 0 0)',
      defaultLookDark: 'oklch(0.205 0 0)',
    });
    paper.style.setProperty('--fn-bg-surface', 'pink');
    expect(readPresetStyles(read)).toEqual({
      designLanguageLight: 'rgb(255, 255, 255)',
      designLanguageDark: 'rgb(255, 255, 255)',
      defaultLookLight: 'rgb(255, 192, 203)',
      defaultLookDark: 'rgb(255, 192, 203)',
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
      expect(observed.defaultLookLight).toBe(true);
      expect(observed.defaultLookDark).toBe(true);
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

export const CalendarSelectionUsesTheHostPrimary: Story = {
  args: { locale: 'en_US', value: new Date(2026, 3, 10).getTime() },
  beforeEach: withoutStorybookTheme,
  render: (args) => (
    <>
      <DatePicker {...args} />
      <Button type={ButtonTypes.primary}>Primary action</Button>
    </>
  ),
  play: async ({ canvasElement }) => {
    const paper = await openPaper(canvasElement);
    const selected = within(paper).getByRole('gridcell', { selected: true });
    const primary = within(canvasElement).getByRole('button', { name: 'Primary action' });
    const samples = [paper, canvasElement];
    const hostTokens = { '--button-primary-background-color': '#006a85', '--button-primary-text-color': '#ffffff' };
    for (const target of samples) {
      for (const [name, value] of Object.entries(hostTokens)) target.style.setProperty(name, value);
    }
    for (const target of [selected, primary]) target.style.setProperty('transition', 'none', 'important');
    const read = () => [selected, primary].map((element) => {
      const style = getComputedStyle(element);
      return [style.backgroundColor, style.color];
    });
    selected.blur();
    const paint = readPresetStyles(read);
    const host = ['rgb(0, 106, 133)', 'rgb(255, 255, 255)'];
    expect([paint.defaultLookLight, paint.defaultLookDark]).toEqual([[host, host], [host, host]]);
    expect(paint.designLanguageLight[0]).toEqual(['rgb(25, 118, 210)', 'rgb(255, 255, 255)']);

    paper.style.setProperty('--button-primary-hover-background-color', '#005e73');
    selected.focus();
    const focused = readPresetStyles(read);
    expect(focused.defaultLookLight[0]).toEqual(['rgb(0, 94, 115)', 'rgb(255, 255, 255)']);
    expect(focused.designLanguageLight[0]).toEqual(['rgb(21, 101, 192)', 'rgb(255, 255, 255)']);
  },
};

export const SelectedUnavailableDayUsesDisabledInk: Story = {
  args: { locale: 'en_US', value: new Date(2026, 3, 10).getTime(), minDate: new Date(2026, 3, 12).getTime() },
  beforeEach: withoutStorybookTheme,
  play: async ({ canvasElement }) => {
    const paper = await openPaper(canvasElement);
    const selected = within(paper).getByRole('gridcell', { selected: true });
    expect(selected).toBeDisabled();
    expect(selected).toHaveClass('Mui-selected', 'Mui-disabled');
    const read = () => {
      const { color, opacity } = getComputedStyle(selected);
      return { color, opacity };
    };
    const hostless = readPresetStyles(read);
    expect.soft(hostless.defaultLookLight).toEqual({ color: 'oklch(0.556 0 0)', opacity: '0.6' });
    expect.soft(hostless.defaultLookDark).toEqual({ color: 'oklch(0.708 0 0)', opacity: '0.6' });

    paper.style.setProperty('--button-primary-text-color', '#abcdef');
    paper.style.setProperty('--vgk-date-calendar-day-disabled-ink', '#123456');
    const hosted = readPresetStyles(read);
    const disabled = { color: 'rgb(18, 52, 86)', opacity: '0.6' };
    expect.soft(hosted.defaultLookLight).toEqual(disabled);
    expect.soft(hosted.defaultLookDark).toEqual(disabled);
  },
};
