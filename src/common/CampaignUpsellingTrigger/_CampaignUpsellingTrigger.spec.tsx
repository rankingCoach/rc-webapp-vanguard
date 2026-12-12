import { render, screen } from '@test-utils/test-utils';
import { fireEvent } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { CampaignUpsellingTrigger } from './CampaignUpsellingTrigger';

vi.mock('@vanguard/LottieAnimationLoader/LottieAnimationLoader', () => ({ LottieAnimationLoader: () => null }));

const UPGRADE = { available: true, productName: 'rankingCoach 360', upgradeLink: '#upgrade-offer' };

describe('CampaignUpsellingTrigger component tests', () => {
  afterEach(() => {
    window.location.hash = '';
  });

  test('renders nothing without an available upgrade', () => {
    const { container, rerender } = render(<CampaignUpsellingTrigger />);
    expect(container.innerHTML).toBe('');

    rerender(<CampaignUpsellingTrigger upgrade={{ ...UPGRADE, available: false }} />);
    expect(screen.queryByTestId('CampaignUpsellingTrigger_TestId')).toBeNull();
  });

  test('renders the offer with the product name', async () => {
    render(<CampaignUpsellingTrigger upgrade={UPGRADE} />);

    const trigger = await screen.findByTestId('CampaignUpsellingTrigger_TestId');
    expect(trigger.textContent).toContain('Get more engagement and increase your budget');
    expect(trigger.textContent).toContain('rankingCoach 360');
    expect(trigger.className).not.toMatch(/cards/i);
  });

  test('cards layout adds the cards class', async () => {
    render(<CampaignUpsellingTrigger upgrade={UPGRADE} layout={'cards'} />);

    expect((await screen.findByTestId('CampaignUpsellingTrigger_TestId')).className).toMatch(/cards/i);
  });

  test('"Learn more" opens the upgrade link', async () => {
    render(<CampaignUpsellingTrigger upgrade={UPGRADE} />);

    fireEvent.click(await screen.findByText('Learn more'));
    expect(window.location.hash).toBe('#upgrade-offer');
  });

  test('"Learn more" with onUpgradeNavigate hands it the upgrade link and leaves location alone', async () => {
    const onUpgradeNavigate = vi.fn();
    render(<CampaignUpsellingTrigger upgrade={UPGRADE} onUpgradeNavigate={onUpgradeNavigate} />);

    fireEvent.click(await screen.findByText('Learn more'));
    expect(onUpgradeNavigate).toHaveBeenCalledExactlyOnceWith('#upgrade-offer');
    expect(window.location.hash).toBe('');
  });
});
