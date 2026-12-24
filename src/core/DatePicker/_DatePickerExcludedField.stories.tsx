import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent as browserEvents } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';
import { DateField } from './DateField';
import './DatePicker';
import styles from './DatePicker.module.scss';

const meta = { title: 'Vanguard/DatePicker/Excluded field paint' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const FieldStates: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => {
    const value = new Date(2026, 3, 10);
    return (
      <div className={styles.container}>
        <style>{'.vanguard-input-grey * { transition: none !important; }'}</style>
        {/* The shared InputBase look excludes grey wrappers. Exercise the picker's own styles on its real field. */}
        <div className="vanguard-input vanguard-input-grey" data-test="plain">
          <DateField value={value} />
        </div>
        <div className="vanguard-input vanguard-input-grey" data-test="disabled">
          <DateField value={value} disabled />
        </div>
        <div className="vanguard-input vanguard-input-grey" data-test="focused">
          <DateField value={value} focused />
        </div>
        <div className="vanguard-input vanguard-input-grey" data-test="invalid">
          <DateField value={value} minDate={new Date(2026, 3, 11)} />
        </div>
        <div className="vanguard-input vanguard-input-grey" data-test="hovered">
          <DateField value={value} />
        </div>
        <span
          data-test="plain-role"
          style={{ backgroundColor: 'var(--vgk-field-fill)', borderColor: 'var(--vgk-field-border-color)' }}
        />
        <span
          data-test="disabled-role"
          style={{
            backgroundColor: 'var(--vgk-role-tint)',
            borderColor: 'var(--vgk-field-disabled-border-color, var(--vgk-field-border-color))',
          }}
        />
        <span data-test="focused-role" style={{ borderColor: 'var(--vgk-field-focus-border-color)' }} />
        <span data-test="invalid-role" style={{ borderColor: 'var(--vgk-field-error-border-color)' }} />
        <span
          data-test="hovered-role"
          style={{ borderColor: 'var(--vgk-field-hover-border-color, var(--vgk-field-border-color))' }}
        />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const part = (id: string, child = '') => canvasElement.querySelector<HTMLElement>(`[data-test="${id}"] ${child}`)!;
    const field = (id: string) => part(id, '.MuiPickersOutlinedInput-root');
    const outline = (id: string) => getComputedStyle(part(id, 'fieldset'));
    await browserEvents.hover(field('hovered'));
    expect(field('hovered').matches(':hover')).toBe(true);
    expect(field('disabled').classList.contains('Mui-disabled')).toBe(true);
    expect(field('invalid').classList.contains('Mui-error')).toBe(true);
    const read = () => ({
      actual: [
        getComputedStyle(field('plain')).backgroundColor,
        outline('disabled').backgroundColor,
        ...['plain', 'disabled', 'focused', 'invalid', 'hovered'].map((id) => outline(id).borderTopColor),
      ],
      expected: [
        getComputedStyle(part('plain-role')).backgroundColor,
        getComputedStyle(part('disabled-role')).backgroundColor,
        ...['plain', 'disabled', 'focused', 'invalid', 'hovered'].map(
          (id) => getComputedStyle(part(`${id}-role`)).borderTopColor,
        ),
      ],
    });
    const { defaultLookLight, defaultLookDark } = readPresetStyles(read);
    expect.soft(defaultLookLight.actual).toEqual(defaultLookLight.expected);
    expect.soft(defaultLookDark.actual).toEqual(defaultLookDark.expected);
  },
};
