import type { CSSProperties } from 'react';
import { expect, within } from 'storybook/test';
import { Skeleton, SkeletonTypes } from '../Skeleton';
import type { Story } from './_Skeleton.default';

const attribute = 'data-design-language';
const setLook = (look: string | null) => {
  if (look === null) document.body.removeAttribute(attribute);
  else document.body.setAttribute(attribute, look);
};
const useLook = (look: string) => () => {
  const previous = document.body.getAttribute(attribute);
  setLook(look);
  return () => setLook(previous);
};
const withoutThemeGrey = { '--fn-bg-hov-n-gl': 'initial' } as CSSProperties;
const samples = ['line', 'circle', 'fill', 'explicit', 'themed', 'hostless'] as const;

const render = () => (
  <>
    <Skeleton testId="line" width={80} height={20} noAnimation />
    <Skeleton testId="circle" type={SkeletonTypes.circle} width={40} height={40} noAnimation />
    <div style={{ width: 80, height: 40 }}>
      <Skeleton testId="fill" type={SkeletonTypes.fill} noAnimation />
    </div>
    <Skeleton testId="explicit" width={80} height={20} borderRadius={10} noAnimation />
    <div style={{ '--fn-bg-hov-n-gl': '#123456', '--vgk-skeleton-fill': '#aabbcc' } as CSSProperties}>
      <Skeleton testId="themed" width={80} height={20} noAnimation />
    </div>
    <div style={withoutThemeGrey}>
      <Skeleton testId="hostless" width={80} height={20} noAnimation />
    </div>
  </>
);

/** Classic and the empty attribute paint one skeleton: 8px corners in the theme's grey, never glass, a tint or a shadow. */
const expectGreySkeleton =
  (grey: string): Story['play'] =>
  async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const look of [null, '']) {
      setLook(look);
      for (const name of samples) {
        const label = `${name} ${look === null ? 'classic' : 'design language'}`;
        await expect(canvas.getByTestId(name), label).toHaveStyle({ boxShadow: 'none' });
        await expect(getComputedStyle(canvas.getByTestId(name)).borderTopLeftRadius, label).toBe(
          { circle: '50%', explicit: '10px' }[name as string] ?? '8px',
        );
      }
      await expect(canvas.getByTestId('line')).toHaveStyle({ backgroundColor: grey });
      await expect(canvas.getByTestId('hostless')).toHaveStyle({ backgroundColor: grey });
      await expect(canvas.getByTestId('themed')).toHaveStyle({ backgroundColor: '#123456' });
    }
  };

export const DesignLanguage: Story = { beforeEach: useLook(''), render, play: expectGreySkeleton('#b9c5d8') };

export const DesignLanguageDark: Story = {
  ...DesignLanguage,
  globals: { theme: 'dark' },
  play: expectGreySkeleton('#18212f'),
};

/** Only the default look fills a skeleton per ground when the theme has no grey of its own. */
export const DefaultLook: Story = {
  beforeEach: useLook('default'),
  render: () => (
    <>
      {render()}
      <span
        data-testid="reference"
        style={{ backgroundColor: 'var(--vgk-ground-skeleton-fill)', borderRadius: 'var(--vgk-role-r-md)' }}
      />
      <span
        data-testid="highlight"
        style={{ backgroundColor: 'color-mix(in srgb, #123456, var(--vgk-role-skeleton-highlight) 24%)' }}
      />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const reference = getComputedStyle(canvas.getByTestId('reference'));
    const hostless = getComputedStyle(canvas.getByTestId('hostless'));
    await expect(hostless.backgroundColor).toBe(reference.backgroundColor);
    await expect(hostless.borderTopLeftRadius).toBe(reference.borderTopLeftRadius);
    const themed = canvas.getByTestId('themed');
    await expect(themed).toHaveStyle({ backgroundColor: '#123456' });
    await expect(canvas.getByTestId('explicit')).toHaveStyle({ borderRadius: '10px' });
    const probe = themed.appendChild(document.createElement('i'));
    probe.style.backgroundColor = 'var(--fn-skeleton-shimmer)';
    const shimmer = getComputedStyle(probe).backgroundColor;
    probe.remove();
    await expect(shimmer).toBe(getComputedStyle(canvas.getByTestId('highlight')).backgroundColor);
  },
};

export const DefaultLookDark: Story = { ...DefaultLook, globals: { theme: 'dark' } };
