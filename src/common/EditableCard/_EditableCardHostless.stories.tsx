import type { StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { EditableCard } from './EditableCard';

export default { title: 'Vanguard/EditableCard/Hostless' };

export const CardPaint: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <style>{'[data-slot="editable-card"], [data-slot="editable-card"]::before { transition: none !important; }'}</style>
      <EditableCard title="First listing" editCallback={() => undefined} border hoverable testId="hoverable">
        Address
      </EditableCard>
      <EditableCard title="Second listing" editCallback={() => undefined} hoverWhenEditable testId="editable">
        Phone number
      </EditableCard>
      <div data-testid="line-role" style={{ color: 'var(--vgk-role-line)' }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const hoverable = canvas.getByTestId('hoverable');
    const editable = canvas.getByTestId('editable');
    const line = canvas.getByTestId('line-role');
    const painted = (color: string) => color !== 'rgba(0, 0, 0, 0)';
    await userEvent.hover(hoverable);
    const ordinary = readPresetStyles(() => ({
      border: getComputedStyle(hoverable).borderTopStyle === 'solid' &&
        getComputedStyle(hoverable).borderTopColor === getComputedStyle(line).color,
      hover: painted(getComputedStyle(hoverable, '::before').backgroundColor),
    }));
    await userEvent.hover(editable);
    const editing = readPresetStyles(() => painted(getComputedStyle(editable, '::before').backgroundColor));
    expect.soft(ordinary.defaultLookLight).toEqual({ border: true, hover: true });
    expect.soft(ordinary.defaultLookDark).toEqual({ border: true, hover: true });
    expect([editing.defaultLookLight, editing.defaultLookDark]).toEqual([true, true]);
  },
};
