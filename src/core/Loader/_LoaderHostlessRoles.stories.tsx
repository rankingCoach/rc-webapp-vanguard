import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';
import { Loader } from './Loader';

const meta = { title: 'Vanguard/Loader/Hostless roles', component: Loader } satisfies Meta<typeof Loader>;
export default meta;
type Story = StoryObj<typeof Loader>;

export const DiscShadowRole: Story = {
  beforeEach: withoutStorybookTheme,
  args: { loading: true },
  render: (args) => (
    <>
      <Loader {...args} />
      <span data-popup-shadow style={{ boxShadow: 'var(--vgk-role-sh-pop)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const disc = canvasElement.querySelector('.uil-ring-css')!;
    const reference = canvasElement.querySelector('[data-popup-shadow]')!;
    const read = () => ({
      actual: getComputedStyle(disc).boxShadow,
      role: getComputedStyle(reference).boxShadow,
    });
    const original = readPresetStyles(read);
    for (const { actual, role } of Object.values(original)) {
      expect(actual).toBe(role);
    }

    const previous = document.body.style.getPropertyValue('--vgk-role-sh-pop');
    const priority = document.body.style.getPropertyPriority('--vgk-role-sh-pop');
    document.body.style.setProperty('--vgk-role-sh-pop', 'none');
    try {
      const updated = readPresetStyles(read);
      for (const { actual, role } of Object.values(updated)) {
        expect(actual).toBe(role);
        expect(actual).toBe('none');
      }
    } finally {
      if (previous) document.body.style.setProperty('--vgk-role-sh-pop', previous, priority);
      else document.body.style.removeProperty('--vgk-role-sh-pop');
    }
  },
};

export const HostlessLightBackdropDims: Story = {
  beforeEach: withoutStorybookTheme,
  args: { loading: true },
  render: (args) => (
    <>
      <Loader {...args} />
      <span data-testid="veil-reference" />
    </>
  ),
  play: ({ canvasElement }) => {
    const veil = canvasElement.querySelector<HTMLElement>('[data-slot=loader]')!;
    const reference = canvasElement.querySelector<HTMLElement>('[data-testid=veil-reference]')!;
    veil.style.animation = 'none';
    const read = () => getComputedStyle(veil).backgroundColor;
    reference.style.backgroundColor = 'color-mix(in srgb, black 45%, transparent)';
    expect(readPresetStyles(read).defaultLookLight).toBe(getComputedStyle(reference).backgroundColor);
    canvasElement.style.setProperty('--fn-shadow', '#123456');
    reference.style.backgroundColor = 'color-mix(in srgb, #123456 45%, transparent)';
    expect(readPresetStyles(read).defaultLookLight).toBe(getComputedStyle(reference).backgroundColor);
  },
};
