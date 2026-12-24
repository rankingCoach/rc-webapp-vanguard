import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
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
      <span data-testid="success-tone" style={{ backgroundColor: 'var(--vgk-role-ok-soft)', color: 'var(--vgk-role-ok-fg)' }} />
      <span data-testid="queue-tone" style={{ backgroundColor: 'var(--vgk-role-accent-soft)' }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const badge = (text: string) => canvas.getByText(text).closest<HTMLElement>('[data-slot="status-badge"]')!;
    const background = (element: HTMLElement) => getComputedStyle(element).backgroundColor;

    await expect(badge('Published')).toHaveStyle({ minHeight: '22px', borderRadius: '999px' });
    await expect(canvas.getByText('Published')).toHaveStyle({ fontSize: '12px', lineHeight: '16px', fontWeight: '700' });
    await expect(background(badge('Published'))).toBe(background(canvas.getByTestId('success-tone')));
    // D39.2: in the designLanguage look the tone wins over host theme tints (was: host #123456 / #654321).
    const successTone = getComputedStyle(canvas.getByTestId('success-tone'));
    await expect(badge('Themed')).toHaveStyle({ backgroundColor: successTone.backgroundColor, color: successTone.color });
    await expect(background(badge('Queued'))).toBe(background(canvas.getByTestId('queue-tone')));
    await expect(getComputedStyle(badge('Published'), '::before').width).toBe('6px');
    await expect(getComputedStyle(badge('No icon'), '::before').content).toBe('none');
    await expect(badge('Compact')).toHaveStyle({ height: '18px', padding: '0px 9px' });

    // Classic carries the same badge: every badge measures and paints the same without the attribute.
    const read = () =>
      Array.from(canvasElement.querySelectorAll<HTMLElement>('[data-slot="status-badge"]')).map((element) => {
        const { height, minHeight, padding, gap, borderRadius, backgroundColor, color } = getComputedStyle(element);
        const dot = getComputedStyle(element, '::before');
        const label = getComputedStyle(element.querySelector('[data-slot="text"]')!);
        return [height, minHeight, padding, gap, borderRadius, backgroundColor, color, dot.content, dot.width]
          .concat(dot.backgroundColor, label.color, label.fontSize, label.fontWeight, label.lineHeight);
      });
    const accepted = read();
    await expect(accepted).toHaveLength(5);
    document.body.removeAttribute('data-design-language');
    await waitFor(() => expect(badge('Published').dataset.look).toBe('classic'));
    await expect(read()).toEqual(accepted);
  },
};
