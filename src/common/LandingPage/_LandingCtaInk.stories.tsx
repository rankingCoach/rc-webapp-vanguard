import type { StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { CarouselSection } from './CarouselSection/CarouselSection';
import styles from './CarouselSection/CarouselSection.module.scss';
import { FinalCTA } from './FinalCTA/FinalCTA';
import { Hero } from './Hero/Hero';

export default { title: 'Vanguard/LandingPage/Hostless CTA errors' };

export const ErrorInk: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <Hero title="Explore the insights" cta={{ label: 'Explore', onClick: () => undefined, error: 'Could not load insights' }} />
      <FinalCTA title="Start a trial" cta={{ label: 'Start', onClick: () => undefined, error: 'Could not start trial' }} />
      <span data-testid="error-ink" style={{ color: 'var(--vgk-role-err-fg)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const errors = ['Could not load insights', 'Could not start trial'].map((copy) => canvas.getByText(copy));
    const role = canvas.getByTestId('error-ink');
    const ink = readPresetStyles(() => errors.map((error) => getComputedStyle(error).color === getComputedStyle(role).color));
    expect.soft(ink.defaultLookLight).toEqual([true, true]);
    expect(ink.defaultLookDark).toEqual([true, true]);
  },
};

export const CarouselBullets: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <CarouselSection
        title="Business tools"
        items={[
          { category: 'One', headline: 'Manage reviews', description: 'Read recent feedback', svg: '' },
          { category: 'Two', headline: 'Update hours', description: 'Publish profile changes', svg: '' },
        ]}
      />
      <span data-testid="bullet-roles" style={{ color: 'var(--vgk-role-fg-muted)', backgroundColor: 'var(--vgk-role-line)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const bullets = [...canvasElement.querySelectorAll<HTMLElement>(`.${styles.bullet}`)];
    const active = bullets.find((bullet) => bullet.style.width === '40px')!;
    const inactive = bullets.find((bullet) => bullet.style.width === '8px')!;
    const roles = within(canvasElement).getByTestId('bullet-roles');
    active.style.transition = 'none';
    inactive.style.transition = 'none';
    const paint = readPresetStyles(() => ({
      active: getComputedStyle(active).backgroundColor === getComputedStyle(roles).color,
      inactive: getComputedStyle(inactive).backgroundColor === getComputedStyle(roles).backgroundColor,
    }));
    expect.soft(paint.defaultLookLight).toEqual({ active: true, inactive: true });
    expect(paint.defaultLookDark).toEqual({ active: true, inactive: true });
  },
};
