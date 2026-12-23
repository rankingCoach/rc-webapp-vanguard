import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { Text, FontWeights } from '../Text/Text';
import { RadioButtonGroup } from './RadioButtonGroup';

export default { title: 'Vanguard/RadioButtonGroup/Label shape' };

export const MediumStandardLabels = {
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previous = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    return () => {
      if (previous === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previous);
      restoreTheme();
    };
  },
  render: () => <RadioButtonGroup
    name="shape-options"
    translate={false}
    defaultValue="selected"
    options={[
      { value: 'plain', labelText: 'Plain label' },
      { value: 'selected', labelText: 'Selected label' },
      { value: 'custom', labelText: <Text fontWeight={FontWeights.regular}>Custom label</Text> },
    ]}
  />,
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const read = () => ['Plain label', 'Selected label', 'Custom label'].map((label) => {
      const { fontSize, lineHeight, fontWeight } = getComputedStyle(canvas.getByText(label));
      return [fontSize, lineHeight, fontWeight];
    });
    const styles = readPresetStyles(read);
    const standard = [['14px', '20px', '500'], ['14px', '20px', '500'], ['14px', '20px', '400']];
    expect(styles.defaultLookLight).toEqual(standard);
    expect(styles.defaultLookDark).toEqual(standard);

    canvasElement.style.setProperty('--theme-weight-regular', '450');
    canvasElement.style.setProperty('--theme-weight-medium', '550');
    try {
      const hosted = [['14px', '20px', '550'], ['14px', '20px', '550'], ['14px', '20px', '450']];
      const hostStyles = readPresetStyles(read);
      expect(hostStyles.defaultLookLight).toEqual(hosted);
      expect(hostStyles.defaultLookDark).toEqual(hosted);
    } finally {
      canvasElement.style.removeProperty('--theme-weight-regular');
      canvasElement.style.removeProperty('--theme-weight-medium');
    }
  },
};
