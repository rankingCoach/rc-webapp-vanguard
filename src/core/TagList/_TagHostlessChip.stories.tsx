import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { Tag } from './Tag/Tag';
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
    expect.soft(styles.shadcnLight).toEqual(['oklch(0.145 0 0)', 'rgb(18, 52, 86)']);
    expect(styles.shadcnDark).toEqual(['oklch(0.985 0 0)', 'rgb(18, 52, 86)']);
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
      light: { rest: rest.shadcnLight, hover: hover.shadcnLight },
      dark: { rest: rest.shadcnDark, hover: hover.shadcnDark },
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
