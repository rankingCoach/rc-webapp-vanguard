import { DashboardCard } from '@common/DashboardCard/DashboardCard';
import {
  ReviewsTypesCheckboxGroup,
  type ReviewsTypesSelection,
} from '@common/ReviewsTypesCheckboxGroup/ReviewsTypesCheckboxGroup';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { Button } from '@vanguard/Button/Button';
import { CheckBox } from '@vanguard/CheckBox/CheckBox';
import { IconNames } from '@vanguard/Icon/IconNames';
import { IconButton } from '@vanguard/IconButton/IconButton';
import { PageSection } from '@vanguard/PageSection/PageSection';
import { RadioButtonGroup } from '@vanguard/RadioButtonGroup/RadioButtonGroup';
import { Switch } from '@vanguard/Switch/Switch';
import { Table } from '@vanguard/Table/Table';
import { TableSelectionCheckbox } from '@vanguard/Table/TableSelectionCheckbox';
import { Tabs } from '@vanguard/Tabs/Tabs';
import { TreeItem } from '@vanguard/TreeView/TreeItem';
import { TreeView } from '@vanguard/TreeView/TreeView';
import { useState } from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';

export default {
  title: 'Vanguard/Default Look/Gallery',
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previousLook = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    return () => {
      if (previousLook === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previousLook);
      restoreTheme();
    };
  },
};

// Compiled control and typography declarations from rc-webapp's Direct Channel theme.
const directChannel = `:root {
  --fn-bg: #fff;
  --fn-bg-surface: #fff;
  --fn-fg: #263349;
  --fn-fg-light: #506586;
  --fn-brd-gl: #b9c5d8;
  --fn-bg-cta: #006a85;
  --n000: #fff;
  --text-typeface: 'Inter', sans-serif;
}`;

const withSheet = <T,>(css: string, measure: () => T): T => {
  const sheet = document.createElement('style');
  sheet.textContent = css;
  document.head.append(sheet);
  try {
    return measure();
  } finally {
    sheet.remove();
  }
};

const galleryViews = <T,>(read: () => T) => {
  const { defaultLookLight, defaultLookDark } = readPresetStyles(read);
  const rc = withSheet(directChannel, () => readPresetStyles(read).defaultLookLight);
  return { defaultLookLight, defaultLookDark, rc };
};

const controlSurface = { backgroundColor: 'var(--fn-bg-surface, var(--vgk-role-surface))' };

const contrast = (border: string, surface: string, opacity: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const context = canvas.getContext('2d')!;
  const luminance = () => {
    const pixel = context.getImageData(0, 0, 1, 1).data;
    const linear = (value: number) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * linear(pixel[0] / 255) + 0.7152 * linear(pixel[1] / 255) + 0.0722 * linear(pixel[2] / 255);
  };
  context.fillStyle = surface;
  context.fillRect(0, 0, 1, 1);
  const background = luminance();
  context.globalAlpha = opacity;
  context.fillStyle = border;
  context.fillRect(0, 0, 1, 1);
  const foreground = luminance();
  return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
};

export const CheckBoxMarksAndContrast = {
  render: () => (
    <div style={controlSurface} data-audit-controls>
      <style>{'[data-audit-controls] .vanguard-checkbox { transition: none }'}</style>
      <CheckBox testId="unchecked" label="Unchecked" />
      <CheckBox testId="checked" label="Checked" defaultChecked />
      <CheckBox testId="mixed" label="Mixed mark" defaultChecked intermediate />
      <CheckBox testId="disabled" label="Disabled unchecked" disabled />
      <div data-testid="native-mixed">
        <TableSelectionCheckbox label="Select some rows" checked={false} indeterminate onCheckedChange={() => {}} />
      </div>
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const view = within(canvasElement);
    const surface = canvasElement.querySelector<HTMLElement>('[data-audit-controls]')!;
    const names = ['unchecked', 'checked', 'mixed', 'disabled', 'native-mixed'];
    const controls = names.map((name) => view.getByTestId(name).querySelector<HTMLElement>('.vanguard-checkbox')!);
    await waitFor(() => controls.forEach((box) => expect(box.querySelector('path')).toBeTruthy()));

    const paint = galleryViews(() => {
      const background = getComputedStyle(surface).backgroundColor;
      return Object.fromEntries(
        controls.map((box, index) => {
          const glyph = box.querySelector('[data-slot=icon]')!;
          const mark = getComputedStyle(glyph.querySelector('path')!);
          const icon = getComputedStyle(glyph);
          const style = getComputedStyle(box);
          const opacity = Number(getComputedStyle(box.closest('[data-slot=checkbox]')!).opacity);
          return [
            names[index],
            {
              border: style.borderTopColor,
              surface: background,
              boxFill: style.backgroundColor,
              contrast: Number(contrast(style.borderTopColor, background, opacity).toFixed(2)),
              markFill: mark.fill,
              opacity: icon.opacity,
              display: icon.display,
              visibility: icon.visibility,
              visible:
                icon.display !== 'none' &&
                icon.visibility === 'visible' &&
                Number(icon.opacity) > 0 &&
                mark.fill !== 'none' &&
                mark.fillOpacity !== '0',
              path: glyph.querySelector('path')!.getAttribute('d'),
            },
          ];
        }),
      );
    });
    for (const [mode, state] of Object.entries(paint)) {
      expect.soft(state.unchecked.visible, mode).toBe(false);
      expect.soft(state.disabled.visible, mode).toBe(false);
      expect.soft(state.unchecked.contrast, mode).toBeGreaterThanOrEqual(3);
      expect.soft(state.disabled.contrast, mode).toBeGreaterThanOrEqual(3);
      expect.soft(state.checked.visible, mode).toBe(true);
      expect.soft(state.mixed.visible, mode).toBe(true);
      expect.soft(state.mixed.path, mode).not.toBe(state.checked.path);
      expect.soft(state['native-mixed'].visible, mode).toBe(true);
      expect.soft(state['native-mixed'].path, mode).toBe(state.mixed.path);
      expect.soft(state['native-mixed'].contrast, mode).toBeGreaterThanOrEqual(3);
    }
  },
};

const requestPageSelection = fn();

export const TableHeaderMixedSelection = {
  render: () => (
    <>
      <CheckBox testId="mixed-reference" checked intermediate />
      <Table
        data={{
          columns: [{ alias: 'item', text: 'Item' }],
          collections: [
            { id: 'a', item: 'Alpha' },
            { id: 'b', item: 'Beta' },
            { id: 'c', item: 'Unavailable' },
            { id: 'd', item: 'Other page' },
          ],
        }}
        clientPagination={{ pageSize: 3 }}
        rowSelection={{
          getRowId: ({ id }) => id,
          canSelectRow: ({ id }) => id !== 'c',
          selectedIds: ['a', 'd'],
          onSelectedIdsChange: requestPageSelection,
        }}
      />
    </>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    requestPageSelection.mockClear();
    const view = within(canvasElement);
    const header = await view.findByRole('checkbox', { name: 'Select all rows on this page' });
    const box = header.closest('[data-slot=checkbox]')!.querySelector('.vanguard-checkbox')!;
    const mark = box.querySelector('[data-slot=icon]')!;
    const minus = view.getByTestId('mixed-reference').querySelector('[data-slot=icon]')!;
    await waitFor(() => {
      expect(mark.querySelector('path')).toBeTruthy();
      expect(minus.querySelector('path')).toBeTruthy();
    });
    expect(header).toBePartiallyChecked();
    expect.soft(getComputedStyle(mark).visibility).toBe('visible');
    expect.soft(Number(getComputedStyle(mark).opacity)).toBeGreaterThan(0);
    expect.soft(mark.querySelector('path')!.getAttribute('d')).toBe(minus.querySelector('path')!.getAttribute('d'));

    await userEvent.click(box);
    expect(requestPageSelection).toHaveBeenCalledTimes(1);
    expect(requestPageSelection).toHaveBeenCalledWith(
      ['a', 'd', 'b'],
      expect.objectContaining({ reason: 'press', source: 'mouse', scope: 'page' }),
    );
    expect(header).toBePartiallyChecked();
  },
};

const ReviewTypes = () => {
  const [value, setValue] = useState<ReviewsTypesSelection>();
  return <ReviewsTypesCheckboxGroup value={value} onChange={setValue} />;
};

export const AllReviewTypesOff = {
  render: () => <ReviewTypes />,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const view = within(canvasElement);
    const all = view.getByText('All', { exact: true });
    const mark = all.closest('[data-slot=checkbox]')!.querySelector('[data-slot=icon]')!;
    await waitFor(() => expect(mark.querySelector('path')).toBeTruthy());
    for (const input of view.getAllByRole('checkbox')) expect(input).not.toBeChecked();
    const style = getComputedStyle(mark);
    expect.soft([style.opacity, style.visibility]).toEqual(['0', 'hidden']);

    await userEvent.click(all);
    for (const input of view.getAllByRole('checkbox')) await expect(input).toBeChecked();
    await waitFor(() => expect(getComputedStyle(mark).visibility).toBe('visible'));
  },
};

export const DisabledCheckBoxHoverFill = {
  render: () => (
    <div data-audit-controls>
      <style>{`[data-audit-controls] { --fn-bg-cta: #123456; --fn-bg-cta-hov: #abcdef; }
        [data-audit-controls] .vanguard-checkbox { transition: none }`}</style>
      <CheckBox testId="disabled-checked" label="Disabled checked" checked disabled />
      <CheckBox testId="disabled-mixed" label="Disabled mixed" checked intermediate disabled />
      <CheckBox testId="enabled-checked" label="Enabled checked" checked />
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const view = within(canvasElement);
    for (const [testId, hoveredFill] of [
      ['disabled-checked', 'rgb(18, 52, 86)'],
      ['disabled-mixed', 'rgb(18, 52, 86)'],
      ['enabled-checked', 'rgb(171, 205, 239)'],
    ]) {
      const wrapper = view.getByTestId(testId);
      const square = wrapper.querySelector<HTMLElement>('.vanguard-checkbox')!;
      expect(getComputedStyle(square).backgroundColor).toBe('rgb(18, 52, 86)');
      await userEvent.hover(square);
      expect(wrapper.matches(':hover')).toBe(true);
      expect.soft(getComputedStyle(square).backgroundColor, testId).toBe(hoveredFill);
    }
  },
};

export const RadioButtonGroupRingContrast = {
  render: () => (
    <div style={controlSurface} data-audit-controls>
      <style>{'[data-audit-controls] .RadioButton-label-text::before { transition: none }'}</style>
      <RadioButtonGroup
        name="gallery-radio"
        defaultValue="one"
        options={[
          { value: 'one', labelText: 'One' },
          { value: 'two', labelText: 'Two' },
        ]}
      />
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const view = within(canvasElement);
    await expect(view.getByRole('radio', { name: 'Two' })).not.toBeChecked();
    const surface = canvasElement.querySelector<HTMLElement>('[data-audit-controls]')!;
    const sample = view.getByText('Two').closest('.RadioButton-label-text')!;
    const paint = galleryViews(() => {
      const border = getComputedStyle(sample, '::before');
      const background = getComputedStyle(surface).backgroundColor;
      return {
        border: border.borderTopColor,
        width: border.borderTopWidth,
        surface: background,
        contrast: Number(contrast(border.borderTopColor, background, 1).toFixed(2)),
      };
    });
    for (const [mode, state] of Object.entries(paint)) {
      expect.soft(state.contrast, `${mode} ${state.border} on ${state.surface}`).toBeGreaterThanOrEqual(3);
    }
  },
};

export const BareCopyFont = {
  render: () => (
    <>
      <Tabs value={0} tabs={[{ label: 'One', component: <p>Tab panel copy</p> }]} />
      <DashboardCard title="Dashboard">
        <p>Dashboard body copy</p>
      </DashboardCard>
      <PageSection>
        <p>Section body copy</p>
      </PageSection>
      <TreeView aria-label="Tree">
        <TreeItem nodeId="one" label="Item" />
      </TreeView>
      <p>Tree output copy</p>
      <div>
        <IconButton icon={IconNames.edit} isActive={false} />
        <p>Icon button caption</p>
      </div>
      <div>
        <Switch />
        <p>Switch caption</p>
      </div>
      <div>
        <Button>Action</Button>
        <p>Button caption</p>
      </div>
    </>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const view = within(canvasElement);
    const labels = [
      'Tab panel copy',
      'Dashboard body copy',
      'Section body copy',
      'Tree output copy',
      'Icon button caption',
      'Switch caption',
      'Button caption',
    ];
    const read = () =>
      Object.fromEntries(labels.map((label) => [label, getComputedStyle(view.getByText(label)).fontFamily]));
    const allFonts = (font: string) => Object.fromEntries(labels.map((label) => [label, font]));
    const paint = galleryViews(read);
    expect.soft(paint.defaultLookLight).toEqual(allFonts('ui-sans-serif, system-ui, sans-serif'));
    expect.soft(paint.defaultLookDark).toEqual(paint.defaultLookLight);
    expect.soft(paint.rc).toEqual(allFonts('Inter, sans-serif'));

    const hostFont = (css: string) => {
      const host = document.createElement('style');
      host.textContent = css;
      document.head.prepend(host);
      try {
        return readPresetStyles(read).defaultLookLight;
      } finally {
        host.remove();
      }
    };
    const georgia = allFonts('Georgia, serif');
    expect
      .soft({
        html: hostFont('html { font-family: Georgia, serif }'),
        body: hostFont(':where(body) { font-family: Georgia, serif }'),
        layeredBody: hostFont('@layer gallery-host { body { font-family: Georgia, serif } }'),
      })
      .toEqual({ html: georgia, body: georgia, layeredBody: georgia });

    const token = withSheet(':root { --text-typeface: Georgia, serif }', () => readPresetStyles(read));
    expect(token.defaultLookLight).toEqual(georgia);

    const { designLanguageLight, designLanguageDark } = readPresetStyles(read);
    expect(designLanguageLight).toEqual(allFonts('Times'));
    expect(designLanguageDark).toEqual(designLanguageLight);
    document.body.removeAttribute('data-design-language');
    try {
      expect(read()).toEqual(designLanguageLight);
    } finally {
      document.body.setAttribute('data-design-language', 'default');
    }
  },
};
