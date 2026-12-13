import type { CSSProperties } from 'react';
import { expect, within } from 'storybook/test';
import { StatusBadge } from '../StatusBadge';
import type { Story } from './_StatusBadge.default';

export const DesignLanguage: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => (
    <>
      <div style={{ '--s100': 'initial', '--i100': 'initial' } as CSSProperties}>
        <StatusBadge status="success" text="Published" />
        <StatusBadge status="queued" text="Queued" />
      </div>
      <div style={{ '--s100': '#123456', '--s900': '#654321' } as CSSProperties}>
        <StatusBadge status="success" text="Themed" />
      </div>
      <StatusBadge status="info" text="No icon" hideIcon />
      <StatusBadge status="success" text="Compact" size="compact" />
      <span data-testid="success-tone" style={{ backgroundColor: 'var(--dl-ok-soft)', color: 'var(--dl-ok-fg)' }} />
      <span data-testid="queue-tone" style={{ backgroundColor: 'var(--dl-accent-soft)' }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const badge = (text: string) => canvas.getByText(text).closest<HTMLElement>('[data-slot="status-badge"]')!;
    const background = (element: HTMLElement) => getComputedStyle(element).backgroundColor;

    await expect(badge('Published')).toHaveStyle({ minHeight: '22px', borderRadius: '999px' });
    await expect(canvas.getByText('Published')).toHaveStyle({ fontSize: '12px', lineHeight: '16px', fontWeight: '600' });
    await expect(background(badge('Published'))).toBe(background(canvas.getByTestId('success-tone')));
    // D39.2: in the designLanguage look the tone wins over host theme tints (was: host #123456 / #654321).
    const successTone = getComputedStyle(canvas.getByTestId('success-tone'));
    await expect(badge('Themed')).toHaveStyle({ backgroundColor: successTone.backgroundColor, color: successTone.color });
    await expect(background(badge('Queued'))).toBe(background(canvas.getByTestId('queue-tone')));
    await expect(getComputedStyle(badge('Published'), '::before').width).toBe('6px');
    await expect(getComputedStyle(badge('No icon'), '::before').content).toBe('none');
    await expect(badge('Compact')).toHaveStyle({ height: '18px', padding: '0px 9px' });
  },
};
