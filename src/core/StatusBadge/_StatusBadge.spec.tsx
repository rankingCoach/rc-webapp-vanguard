import { appScreen, render, waitFor } from '@test-utils/test-utils';
import { getColorsBasedOnStatus } from '@vanguard/StatusBadge/status-badge-get-colors-based-on-status';
import { StatusBadge } from '@vanguard/StatusBadge/StatusBadge';
import styles from '@vanguard/StatusBadge/StatusBadge.module.scss';
import { StatusBadgeIcon } from '@vanguard/StatusBadge/StatusBadgeIcon/StatusBadgeIcon';
import iconStyles from '@vanguard/StatusBadge/StatusBadgeIcon/StatusBadgeIcon.module.scss';
import { FontWeights } from '@vanguard/Text/Text';
import React from 'react';
import { describe, expect, it } from 'vitest';

const getBadge = (text: string) => appScreen.getByText(text).parentElement as HTMLElement;

describe('Vanguard StatusBadge ado status', () => {
  it('maps to the scoped Ado colours', () => {
    const colors = getColorsBasedOnStatus('ado');
    expect(colors.bgColor).toBe('--status-badge-ado-background-color');
    expect(colors.textColor).toBe('--status-badge-ado-text-color');
    expect(colors.iconColor).toBe('--agent-base');
  });

  it('paints the 12% Ado fill and the Ado text colour', async () => {
    await render(<StatusBadge status={'ado'} text={'New'} hideIcon translate={false} />);
    const text = appScreen.getByText('New');
    expect(getBadge('New').style.backgroundColor).toBe('var(--status-badge-ado-background-color)');
    expect(text.style.color).toBe('var(--status-badge-ado-text-color)');
  });
});

describe('Vanguard StatusBadge compact size', () => {
  it('is not compact by default', async () => {
    await render(<StatusBadge status={'ado'} text={'New'} hideIcon translate={false} />);
    const text = appScreen.getByText('New');
    expect(getBadge('New').classList.contains(styles.compact)).toBe(false);
    expect(text.style.fontSize).toBe('');
  });

  it('adds the compact class and leaves the text size and weight to the sheet', async () => {
    await render(<StatusBadge status={'ado'} text={'New'} size={'compact'} hideIcon translate={false} />);
    const text = appScreen.getByText('New');
    expect(getBadge('New').classList.contains(styles.compact)).toBe(true);
    expect(text.style.fontSize).toBe('');
    expect(text.style.fontWeight).toBe('var(--vanguard-status-badge-weight, 400)');
  });

  it('keeps the compact label on one line, ending in an ellipsis', async () => {
    await render(<StatusBadge status={'ado'} text={'New'} size={'compact'} hideIcon translate={false} />);
    const text = appScreen.getByText('New');
    expect(text.classList.contains(styles.compactLabel)).toBe(true);
    expect(text.style.whiteSpace).toBe('nowrap');
    expect(text.style.overflow).toBe('hidden');
    expect(text.style.textOverflow).toBe('ellipsis');
  });

  it('lets the default label wrap', async () => {
    await render(<StatusBadge status={'ado'} text={'New'} hideIcon translate={false} />);
    const text = appScreen.getByText('New');
    expect(text.classList.contains(styles.compactLabel)).toBe(false);
    expect(text.style.textOverflow).toBe('');
  });

  it('keeps an explicit fontWeight', async () => {
    await render(
      <StatusBadge
        status={'ado'}
        text={'New'}
        size={'compact'}
        fontWeight={FontWeights.medium}
        hideIcon
        translate={false}
      />,
    );
    expect(appScreen.getByText('New').style.fontWeight).toBe('500');
  });

  it('is ignored by the big variant', async () => {
    await render(<StatusBadge status={'ado'} text={'New'} size={'compact'} variant={'big'} translate={false} />);
    expect(appScreen.getByText('New').style.fontSize).toBe('');
  });
});

describe('Vanguard StatusBadge big variant glow', () => {
  const getGlow = (container: HTMLElement) => container.querySelector(`.${styles.gradient}`) as HTMLElement;

  it('uses --agent-base-rgb for a reversed Ado badge', async () => {
    const { container } = await render(
      <StatusBadge status={'ado'} text={'New'} variant={'big'} iconVariant={'reverse'} translate={false} />,
    );
    const boxShadow = getGlow(container).style.boxShadow;
    expect(boxShadow).toContain('var(--agent-base-rgb)');
    expect(boxShadow).not.toContain('--status-badge-ado-background-color');
  });

  it('uses --agent-base-rgb for a normal Ado badge', async () => {
    const { container } = await render(<StatusBadge status={'ado'} text={'New'} variant={'big'} translate={false} />);
    expect(getGlow(container).style.boxShadow).toContain('var(--agent-base-rgb)');
  });

  it("keeps deriving the glow from the fill's -rgb sibling for the other statuses", async () => {
    const { container } = await render(
      <StatusBadge status={'live'} text={'Live'} variant={'big'} iconVariant={'reverse'} translate={false} />,
    );
    expect(getGlow(container).style.boxShadow).toContain('var(--s100-rgb)');
  });
});

describe('Vanguard StatusBadgeIcon ado colours', () => {
  it('declares the Ado colours on its own root, so it works outside a badge', async () => {
    const { container } = await render(<StatusBadgeIcon status={'ado'} hasIconReverse />);
    await waitFor(() => expect(container.querySelector(`.${iconStyles.statusBadgeIcon}`)).not.toBeNull());
    const icon = container.querySelector(`.${iconStyles.statusBadgeIcon}`) as HTMLElement;
    expect(icon.style.backgroundColor).toBe('var(--status-badge-ado-background-color)');
  });
});

describe('Vanguard StatusBadge glass variant', () => {
  it('renders the text on the glass pill, without the status icon', async () => {
    const { container } = await render(
      <StatusBadge variant={'glass'} status={'danger'} text={'Image'} translate={false} />,
    );
    const badge = getBadge('Image');
    expect(badge.classList.contains(styles.glass)).toBe(true);
    expect(badge.style.backgroundColor).toBe('');
    expect(container.querySelector(`.${iconStyles.statusBadgeIcon}`)).toBeNull();
  });

  it('paints white text on one line, ending in an ellipsis', async () => {
    await render(<StatusBadge variant={'glass'} status={'neutral'} text={'Image'} translate={false} />);
    const text = appScreen.getByText('Image');
    expect(text.style.color).toBe('var(--fn-fg-on-dark)');
    expect(text.style.whiteSpace).toBe('nowrap');
    expect(text.style.textOverflow).toBe('ellipsis');
  });

  it('keeps the other variants off the glass', async () => {
    await render(<StatusBadge status={'neutral'} text={'Small'} hideIcon translate={false} />);
    expect(getBadge('Small').classList.contains(styles.glass)).toBe(false);
  });
});
