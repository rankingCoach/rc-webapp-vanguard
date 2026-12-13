import './Select.module.scss';
import '../DateRangePicker/DateRangePicker.scss';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, userEvent, within } from 'storybook/test';
import { Select, type SelectOptionsComponentProps } from './Select';

export default { title: 'Vanguard/Select/Custom range preview' } satisfies Meta;

const options = [{ key: 'preview', value: 'preview', title: 'Range preview' }];

const RangePreview = ({ title }: SelectOptionsComponentProps) => (
  <div className="date-range-picker-dropdown">
    {['rdrStartEdge', 'rdrInRange', 'rdrEndEdge'].map((rangeClass) => (
      <div key={rangeClass} className="rdrDay">
        <span className={rangeClass} />
        <span className="rdrDayNumber">
          <span className="paragraph" data-testid="range-preview-label">
            {title}
          </span>
        </span>
      </div>
    ))}
  </div>
);

export const SelectedRangePreviewInk: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => <Select label="Range preview" options={options} value="preview" customOptionsRenderer={RangePreview} />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('combobox'));
    const listbox = await within(document.body).findByRole('listbox');
    const selected = within(listbox).getByRole('option');
    expect(selected).toHaveAttribute('aria-selected', 'true');
    const labels = within(selected).getAllByTestId('range-preview-label');
    expect(labels).toHaveLength(3);
    const selectInk = 'rgb(35, 57, 123)';
    const previewInk = 'rgb(37, 83, 61)';
    const readInk = () => labels.map((label) => getComputedStyle(label).color);
    const { body } = document;
    const previousLook = body.getAttribute('data-design-language');
    listbox.style.setProperty('--fn-fg', previewInk);
    listbox.style.setProperty('--fn-fg-cta', selectInk);
    listbox.style.setProperty('--fn-bg-cta-fg', 'rgb(155, 44, 27)');
    try {
      body.removeAttribute('data-design-language');
      expect.soft(readInk(), 'classic custom preview ink').toEqual([selectInk, selectInk, selectInk]);
      const { designLanguageLight, designLanguageDark, defaultLookLight, defaultLookDark } = readPresetStyles(readInk);
      expect.soft(designLanguageLight, 'designLanguage light preview ink').toEqual([selectInk, selectInk, selectInk]);
      expect.soft(designLanguageDark, 'designLanguage dark preview ink').toEqual([selectInk, selectInk, selectInk]);
      // Default Select labels inherit the foreground of the preview, including its range endpoints.
      expect.soft(defaultLookLight, 'default light preview ink').toEqual([previewInk, previewInk, previewInk]);
      expect.soft(defaultLookDark, 'default dark preview ink').toEqual([previewInk, previewInk, previewInk]);
    } finally {
      if (previousLook === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previousLook);
      listbox.style.removeProperty('--fn-fg');
      listbox.style.removeProperty('--fn-fg-cta');
      listbox.style.removeProperty('--fn-bg-cta-fg');
    }
  },
};
