import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { expectFocusOutlineInEveryLook, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { CSSProperties } from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';
import { Tag } from './Tag/Tag';
import { TagList } from './TagList';
import { TagType } from './Tag/TagType.enum';

const meta = { title: 'Vanguard/Tag/Hostless filled chip', component: Tag } satisfies Meta<typeof Tag>;
export default meta;
type Story = StoryObj<typeof Tag>;

export const FilledChipInk: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <Tag variant="chip-filled" text="Scheduled" />
      <div style={{ '--button-muted-text-color': '#123456' } as CSSProperties}>
        <Tag variant="chip-filled" text="Branded" />
      </div>
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const plain = canvas.getByText('Scheduled');
    const custom = canvas.getByText('Branded');
    const styles = readPresetStyles(() => [getComputedStyle(plain).color, getComputedStyle(custom).color]);
    expect.soft(styles.defaultLookLight).toEqual(['oklch(0.145 0 0)', 'rgb(18, 52, 86)']);
    expect(styles.defaultLookDark).toEqual(['oklch(0.985 0 0)', 'rgb(18, 52, 86)']);
  },
};

export const TagDebtPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <Tag variant="chip" text="Default chip" />
      <Tag variant="chip" type={TagType.primary} text="Primary chip" />
      <Tag variant="chip-filled" text="Filled chip" />
      <Tag text="Removable" hasDeleteBtn />
      <div style={{ '--fn-bg-surface': '#123456' } as CSSProperties}>
        <Tag variant="chip" text="Branded chip" />
      </div>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const tag = (label: string) => canvas.getByText(label).closest('[data-slot="tag"]')!;
    const remove = tag('Removable').querySelector<HTMLElement>('[data-slot="tag-delete"]')!;
    const icon = await waitFor(() => {
      const svg = remove.querySelector('svg');
      expect(svg).not.toBeNull();
      return svg!;
    });
    remove.style.transition = 'none';
    icon.style.transition = 'none';
    const paint = () => ({
      button: getComputedStyle(remove).backgroundColor,
      icon: [getComputedStyle(icon).color, getComputedStyle(icon).fill],
    });
    const rest = readPresetStyles(() => ({
      chip: getComputedStyle(tag('Default chip')).backgroundColor,
      primary: getComputedStyle(tag('Primary chip')).backgroundColor,
      filled: getComputedStyle(tag('Filled chip')).backgroundColor,
      branded: getComputedStyle(tag('Branded chip')).backgroundColor,
      remove: paint(),
    }));
    await userEvent.hover(remove);
    const hover = readPresetStyles(paint);

    expect({
      light: { rest: rest.defaultLookLight, hover: hover.defaultLookLight },
      dark: { rest: rest.defaultLookDark, hover: hover.defaultLookDark },
    }).toEqual({
      light: {
        rest: {
          chip: 'oklch(1 0 0)',
          primary: 'oklch(0.97 0 0)',
          filled: 'oklch(0.97 0 0)',
          branded: 'rgb(18, 52, 86)',
          remove: { button: 'oklch(1 0 0)', icon: ['oklch(0.556 0 0)', 'oklch(0.556 0 0)'] },
        },
        hover: { button: 'oklch(0.205 0 0)', icon: ['oklch(1 0 0)', 'oklch(1 0 0)'] },
      },
      dark: {
        rest: {
          chip: 'oklch(0.205 0 0)',
          primary: 'oklch(0.269 0 0)',
          filled: 'oklch(0.269 0 0)',
          branded: 'rgb(18, 52, 86)',
          remove: { button: 'oklch(0.205 0 0)', icon: ['oklch(0.708 0 0)', 'oklch(0.708 0 0)'] },
        },
        hover: { button: 'oklch(0.922 0 0)', icon: ['oklch(0.205 0 0)', 'oklch(0.205 0 0)'] },
      },
    });
  },
};

export const RemovableTagVariantDebtPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <Tag text="Default removable" hasDeleteBtn />
      <Tag text="Primary removable" type={TagType.primary} hasDeleteBtn />
      <Tag text="Default pill" />
      <Tag text="Primary pill" type={TagType.primary} />
      <div style={{ '--fn-bg-hov-n-gl': '#123456', '--s400': '#345678' } as CSSProperties}>
        <Tag text="Branded default" hasDeleteBtn />
        <Tag text="Branded primary" type={TagType.primary} hasDeleteBtn />
      </div>
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const fill = (name: string) => getComputedStyle(canvas.getByText(name).closest('[data-slot="tag"]')!).backgroundColor;
    const mixedFill = (color: string, share: number) => {
      const swatch = document.createElement('span');
      swatch.style.backgroundColor = `color-mix(in srgb, ${color} ${share}%, transparent)`;
      canvasElement.append(swatch);
      const background = getComputedStyle(swatch).backgroundColor;
      swatch.remove();
      return background;
    };
    const paint = readPresetStyles(() => ({
      removable: [fill('Default removable'), fill('Primary removable')],
      pills: [fill('Default pill'), fill('Primary pill')],
      branded: [fill('Branded default'), fill('Branded primary')],
    }));
    const branded = [mixedFill('#123456', 16), mixedFill('#345678', 8)];

    expect({ light: paint.defaultLookLight, dark: paint.defaultLookDark }).toEqual({
      light: {
        removable: [mixedFill('oklch(0.556 0 0)', 16), mixedFill('oklch(0.205 0 0)', 8)],
        pills: ['oklch(0.97 0 0)', 'oklch(0.205 0 0)'],
        branded,
      },
      dark: {
        removable: [mixedFill('oklch(0.708 0 0)', 16), mixedFill('oklch(0.922 0 0)', 8)],
        pills: ['oklch(0.269 0 0)', 'oklch(0.922 0 0)'],
        branded,
      },
    });
  },
};

const removeTag = fn();
const innerAction = fn();

export const KeyboardRemovableTag: Story = {
  beforeEach: () => {
    removeTag.mockClear();
    innerAction.mockClear();
    return withoutStorybookTheme();
  },
  render: () => (
    <>
      <button type="button">Before tags</button>
      <TagList tags={[{
        id: 'city',
        text: 'Berlin',
        hasDeleteBtn: true,
        deleteBtnCallback: removeTag,
        hasInnerElement: true,
        innerElement: <button type="button" onClick={innerAction}>Change radius</button>,
      }]} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    canvas.getByRole('button', { name: 'Before tags' }).focus();
    await userEvent.tab();
    expect(canvas.getByRole('button', { name: 'Change radius' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');
    expect(innerAction).toHaveBeenCalledTimes(2);
    expect(removeTag).not.toHaveBeenCalled();
    await userEvent.tab();
    const remove = canvasElement.querySelector<HTMLElement>('[data-slot="tag-delete"]')!;
    expectFocusOutlineInEveryLook(remove);
    expect(canvas.getByRole('button', { name: 'Remove Berlin' })).toBe(remove);
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');
    expect(removeTag.mock.calls).toEqual([['city'], ['city']]);
    expect(innerAction).toHaveBeenCalledTimes(2);
  },
};
