import type { CSSProperties } from 'react';
import { expect, within } from 'storybook/test';
import { Skeleton } from '../Skeleton';
import type { Story } from './_Skeleton.default';

export const DesignLanguage: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => (
    <>
      <div style={{ '--fn-bg-hov-n-gl': 'initial' } as CSSProperties}>
        <Skeleton testId="sample" width={80} height={20} noAnimation />
      </div>
      <div style={{ '--fn-bg-hov-n-gl': '#123456', '--vgk-skeleton-fill': '#aabbcc' } as CSSProperties}>
        <Skeleton testId="themed" width={80} height={20} noAnimation />
      </div>
      <Skeleton testId="explicit" width={80} height={20} borderRadius={10} noAnimation />
      <span data-testid="reference" style={{ backgroundColor: 'var(--dl-skeleton-fill)', borderRadius: 'var(--dl-r-sm)' }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const sample = getComputedStyle(canvas.getByTestId('sample'));
    const reference = getComputedStyle(canvas.getByTestId('reference'));
    await expect(sample.backgroundColor).toBe(reference.backgroundColor);
    await expect(sample.borderTopLeftRadius).toBe(reference.borderTopLeftRadius);
    await expect(canvas.getByTestId('themed')).toHaveStyle({ backgroundColor: '#123456' });
    await expect(canvas.getByTestId('explicit')).toHaveStyle({ borderRadius: '10px' });
  },
};
