import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor, within } from 'storybook/test';
import { DateRangePickerBase } from './DateRangePicker/DateRangePickerBase/DateRangePickerBase';
import { DocumentDisplay } from './Documents/DocumentDisplay/DocumentDisplay';

const meta = { title: 'Vanguard/Hostless/File and selected range ink' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const mountDefaultLook = () => {
  const restoreTheme = withoutStorybookTheme();
  const previous = document.body.getAttribute('data-design-language');
  document.body.setAttribute('data-design-language', 'default');
  return () => {
    if (previous === null) document.body.removeAttribute('data-design-language');
    else document.body.setAttribute('data-design-language', previous);
    restoreTheme();
  };
};

export const SelectedRange: Story = {
  beforeEach: mountDefaultLook,
  render: () => {
    const date = { startDate: new Date(2026, 3, 10), endDate: new Date(2026, 3, 10) };
    return (
      <>
        <DateRangePickerBase
          condition
          view="predefined"
          initialDate={date}
          staticRanges={[
            { label: 'Selected range', range: () => date, isSelected: () => true, hasCustomRendering: true },
          ]}
        />
        <span data-testid="selected-role" style={{ color: 'var(--vgk-role-accent)' }} />
      </>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const label = await canvas.findByText('Selected range');
    expect(label).toHaveClass('rc-text');
    const ink = () => getComputedStyle(label).color;
    const role = canvas.getByTestId('selected-role');
    const observed = readPresetStyles(() => ({ ink: ink(), role: getComputedStyle(role).color }));
    expect.soft(observed.defaultLookLight.ink).toBe(observed.defaultLookLight.role);
    expect.soft(observed.defaultLookDark.ink).toBe(observed.defaultLookDark.role);
    label.parentElement!.style.setProperty('--p500', '#123456');
    expect(ink()).toBe('rgb(18, 52, 86)');
    document.body.removeAttribute('data-design-language');
    try {
      await waitFor(() => expect(label.style.color).toBe('var(--p500)'));
    } finally {
      document.body.setAttribute('data-design-language', 'default');
    }
  },
};

const pixel =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

export const FileNameUsesClosestHostInk: Story = {
  beforeEach: mountDefaultLook,
  render: () => (
    <div data-testid="collapse-theme">
      <style>{'[data-testid="collapse-theme"] .MuiCollapse-root { --n500: rgb(18, 52, 86); }'}</style>
      <DocumentDisplay fileSrc={pixel} fileName="invoice.png" fileMimeType="image/png" showDownload={false} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const label = within(canvasElement).getByText('invoice.png');
    const inks = readPresetStyles(() => getComputedStyle(label).color);
    expect.soft(inks.defaultLookLight).toBe('rgb(18, 52, 86)');
    expect.soft(inks.defaultLookDark).toBe('rgb(18, 52, 86)');
    document.body.removeAttribute('data-design-language');
    try {
      await waitFor(() => expect(label.style.color).toBe('var(--n500)'));
    } finally {
      document.body.setAttribute('data-design-language', 'default');
    }
  },
};
