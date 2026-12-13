import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';
import { Input } from '../Input/Input';
import { Textarea } from './Textarea';

export default { title: 'Vanguard/Textarea/Editor insets' };

export const WithoutCounter = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <Textarea id="without-counter" counter={false} value="One line" />
      <Textarea id="with-counter" counter maxLength={100} value="One line" />
      <Input id="ordinary-input" value="One line" />
    </>
  ),
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const read = () => ['without-counter', 'with-counter', 'ordinary-input'].map((id) => {
      const input = canvasElement.querySelector(`#${id}`)!;
      const root = input.closest('.vanguard-input')!;
      return [
        getComputedStyle(input).padding,
        getComputedStyle(root.querySelector('.vanguard-input-backdrop')!).paddingBlock,
        getComputedStyle(input.closest('.MuiInputBase-root')!).paddingBottom,
      ];
    });
    const styles = readPresetStyles(read);
    const compact = [['8px 12px', '8px', '0px'], ['4px 12px', '4px', '28px'], ['4px 12px', '4px', '0px']];
    expect(styles.defaultLookLight).toEqual(compact);
    expect(styles.defaultLookDark).toEqual(compact);

    const textarea = canvasElement.querySelector('#without-counter')!.closest<HTMLElement>('[data-slot=textarea]')!;
    textarea.style.setProperty('--vgk-textarea-editor-padding-block', '4px');
    try {
      const restored = readPresetStyles(read);
      const previous = [['4px 12px', '4px', '0px'], ...compact.slice(1)];
      expect(restored.defaultLookLight).toEqual(previous);
      expect(restored.defaultLookDark).toEqual(previous);
    } finally {
      textarea.style.removeProperty('--vgk-textarea-editor-padding-block');
    }
  },
};
