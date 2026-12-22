import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { MobileAppStepList } from './MobileAppStepList';

export default { title: 'Components/MobileAppStepList', component: MobileAppStepList };

export const HostlessStepsPaint = {
  beforeEach: withoutStorybookTheme,
  render: () => <MobileAppStepList steps={['Open the app', 'Scan the code']} testId="step-paint" />,
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const wrapper = within(canvasElement).getByTestId('step-paint');
    const label = within(wrapper).getByText('1');
    const read = () => [getComputedStyle(label.parentElement!).backgroundColor, getComputedStyle(label).color];
    const paint = readPresetStyles(read);
    expect(paint.defaultLookLight[0]).not.toBe('rgba(0, 0, 0, 0)');
    expect(paint.defaultLookDark[0]).not.toBe('rgba(0, 0, 0, 0)');
    expect(paint.defaultLookLight[1]).toBe('rgb(0, 73, 93)');
    expect(paint.defaultLookDark[1]).toBe('rgb(52, 223, 223)');
    wrapper.style.setProperty('--agent-shader-light-end-col2-rgb', '12, 34, 56');
    wrapper.style.setProperty('--agent-shader-light-end-col2', '#234567');
    const hosted = readPresetStyles(read);
    expect(hosted.defaultLookLight).toEqual(hosted.designLanguageLight);
    expect(hosted.defaultLookDark).toEqual(hosted.designLanguageDark);
  },
};
